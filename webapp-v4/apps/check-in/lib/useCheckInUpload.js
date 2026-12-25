/**
 * Owns the ferropoly-main check-in upload queue and its retry lifecycle.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 25.12.2026
 */
import {computed, onMounted, onUnmounted, ref} from 'vue';
import {useGameplayStore} from '../../../lib/store/GameplayStore';
import {useCheckInStore} from '../store/CheckInStore';
import {useChallengesStore} from '../../../common/store/challengesStore';
import {usePicBucketStore} from '../../../lib/store/PicBucketStore';
import {useToast} from 'primevue/usetoast';
import {getAuthToken} from '../../../common/adapters/authToken';
import {announcePicture, uploadPicture, confirmPicture} from './picUploader';
import {savePendingPicture, listPendingPictures, removePendingPicture} from './pendingPictures';
import geograph from './geograph';
import {usePropertyStore} from '../../../lib/store/PropertyStore';
import {prepareUploadMedia} from './prepareUploadMedia';

/** Creates the state and callbacks shared by check-in picture and challenge uploads. */
export const useCheckInUpload = () => {
  const gameplayStore = useGameplayStore();
  const checkInStore = useCheckInStore();
  const challengesStore = useChallengesStore();
  const picBucketStore = usePicBucketStore();
  const propertyStore = usePropertyStore();
  const toast = useToast();

  const isUploading = ref(false);
  const uploadSuccess = ref(false);
  const uploadedThumbnailUrl = ref(null);
  const retryStatus = ref('');
  const selectedProperty = ref(null);
  const propertyDialogVisible = ref(false);
  const pendingFile = ref(null);
  const positionUpdateTrigger = ref(0);
  const pendingPictures = ref([]);

  /** Refreshes and stores contributions after a challenge picture has been uploaded. */
  const refreshChallengeContributions = async (picture, gameId, teamId) => {
    if (!picture.challengeId) {
      return;
    }
    const challenge = challengesStore.challenges.find(item => item._id === picture.challengeId);
    if (!challenge) {
      return;
    }
    try {
      challenge.contributions = await challengesStore.loadContributions({challengeId: picture.challengeId, teamId});
    }
    catch (err) {
      console.error('Challenge contributions could not be refreshed', err);
    }
  };

  /** Checks whether a challenge submission is still within its deadline. */
  const isChallengeSubmissionOpen = picture => {
    if (!picture.challengeId) {
      return true;
    }
    const challengeEnd = new Date(picture.challengeEnd).getTime();
    return Number.isFinite(challengeEnd) && Date.now() <= challengeEnd;
  };

  const nearestProperties = computed(() => {
    void positionUpdateTrigger.value;
    const currentPosition = geograph.getLastLocation();
    if (!currentPosition || !currentPosition.lat || !currentPosition.lng) {
      return [];
    }

    const properties = [...propertyStore.properties.values()];
    const propertiesWithDistance = properties
        .filter(property => property.location && property.location.position && property.location.position.lat && property.location.position.lng)
        .map(property => ({
          uuid:     property.uuid,
          name:     property.location.name,
          distance: calculateDistance(
              currentPosition.lat,
              currentPosition.lng,
              property.location.position.lat,
              property.location.position.lng
          )
        }));

    return propertiesWithDistance
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 10);
  });

  /** Calculates the distance between two latitude/longitude coordinates in kilometres. */
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const radius = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return radius * c;
  };

  /** Marks the nearest-property calculation dirty after a location update. */
  const handlePositionUpdate = () => {
    positionUpdateTrigger.value++;
  };

  /** Loads pending pictures and resumes the shared upload queue when this component mounts. */
  const initialiseUploadQueue = () => {
    geograph.on('player-position-update', handlePositionUpdate);
    window.addEventListener('online', uploadPendingPictures);
    loadPendingPictures().then(() => uploadPendingPictures());
  };

  /** Removes the queue and position listeners when this component unmounts. */
  const disposeUploadQueue = () => {
    geograph.removeListener('player-position-update', handlePositionUpdate);
    window.removeEventListener('online', uploadPendingPictures);
  };

  onMounted(initialiseUploadQueue);
  onUnmounted(disposeUploadQueue);

  /** Loads only locally queued pictures for the current game and team. */
  const loadPendingPictures = async () => {
    try {
      pendingPictures.value = (await listPendingPictures()).filter(picture =>
        picture.gameId === checkInStore.gameId && picture.teamId === checkInStore.team?.uuid);
    }
    catch (err) {
      console.error('Could not read locally saved pictures', err);
      toast.add({severity: 'error', summary: 'Lokaler Speicher', detail: 'Gespeicherte Bilder konnten nicht gelesen werden.', life: 5000});
    }
  };

  /** Uploads locally queued pictures unless a property selection is awaiting confirmation. */
  const uploadPendingPictures = async () => {
    if (isUploading.value || propertyDialogVisible.value || pendingFile.value || !gameplayStore.gameActive || !navigator.onLine || !checkInStore.gameId || !checkInStore.team?.uuid) {
      return;
    }
    isUploading.value = true;
    try {
      await loadPendingPictures();
      for (const picture of pendingPictures.value) {
        if (!gameplayStore.gameActive || !navigator.onLine) {
          break;
        }
        await uploadPendingPicture(picture);
      }
    }
    catch (err) {
      handleError('Gespeicherte Bilder konnten nicht hochgeladen werden', err);
    }
    finally {
      isUploading.value = false;
      retryStatus.value = '';
    }
  };

  /** Processes a queued picture, enforces challenge deadlines and removes completed items. */
  const uploadPendingPicture = async picture => {
    try {
      if (!isChallengeSubmissionOpen(picture)) {
        await removePendingPicture(picture.id);
        await loadPendingPictures();
        return false;
      }
      const {largeBlob, thumbBlob} = await prepareUploadMedia(picture.file);
      if (!isChallengeSubmissionOpen(picture)) {
        await removePendingPicture(picture.id);
        await loadPendingPictures();
        return false;
      }
      const success = await performUpload(largeBlob, thumbBlob, picture.lastModifiedDate, picture);
      if (success) {
        await removePendingPicture(picture.id);
        await loadPendingPictures();
        return true;
      }
      if (!isChallengeSubmissionOpen(picture)) {
        await removePendingPicture(picture.id);
        await loadPendingPictures();
      }
      return false;
    }
    catch (err) {
      handleError('Gespeicherte Datei konnte nicht verarbeitet oder entfernt werden', err);
      return false;
    }
  };

  /** Holds ordinary pictures for optional property selection and forwards challenge media directly. */
  const onFileSelect = async (event, challengeId = null, challengeEnd = null) => {
    const file = event.files[0];
    const pictureDeadline = {challengeId, challengeEnd};
    if (!file || isUploading.value || propertyDialogVisible.value || !isChallengeSubmissionOpen(pictureDeadline)) {
      return;
    }

    if (!challengeId && selectedProperty.value === null) {
      pendingFile.value = file;
      propertyDialogVisible.value = true;
      return;
    }

    const propertyId = challengeId ? null : selectedProperty.value;
    selectedProperty.value = null;
    await uploadFile(file, challengeId, challengeEnd, propertyId);
  };

  /** Applies the optional property choice to the waiting picture and starts its upload. */
  const confirmPropertySelection = async () => {
    const file = pendingFile.value;
    if (!file || isUploading.value) {
      return;
    }

    const propertyId = selectedProperty.value;
    pendingFile.value = null;
    propertyDialogVisible.value = false;
    selectedProperty.value = null;
    await uploadFile(file, null, null, propertyId);
  };

  /** Saves a selected file locally before uploading it or leaving it queued for a later connection. */
  const uploadFile = async (file, challengeId, challengeEnd, propertyId) => {
    isUploading.value = true;
    uploadSuccess.value = false;
    retryStatus.value = '';

    let saved = false;
    try {
      const position = geograph.getLastLocation();
      const picture = {
        file,
        gameId: checkInStore.gameId,
        teamId: checkInStore.team.uuid,
        propertyId,
        challengeId,
        challengeEnd,
        lastModifiedDate: new Date(file.lastModified || Date.now()).toISOString(),
        position: position ? {lat: position.lat, lng: position.lng, accuracy: position.accuracy} : null
      };
      picture.id = await savePendingPicture(picture);
      saved = true;
      await loadPendingPictures();
      if (navigator.onLine) {
        await uploadPendingPicture(picture);
      }
      else {
        toast.add({severity: 'info', summary: 'Datei gespeichert', detail: 'Die Datei wird bei der nächsten Verbindung hochgeladen.', life: 5000});
      }
    }
    catch (error) {
      handleError(saved ? 'Datei bleibt lokal gespeichert' : 'Datei konnte nicht lokal gespeichert werden', error, saved);
    }
    finally {
      isUploading.value = false;
    }
  };

  /** Retries a single upload step with increasing delays without repeating completed steps. */
  const retryStep = async (step, operation) => {
    const delays = [500, 1000, 2000, 4000];

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const result = await new Promise((resolve, reject) => {
          Promise.resolve(operation((err, data) => err ? reject(err) : resolve(data))).catch(reject);
        });
        retryStatus.value = '';
        return result;
      }
      catch (err) {
        if (attempt === delays.length) {
          retryStatus.value = '';
          throw err;
        }

        const seconds = delays[attempt] / 1000;
        retryStatus.value = `Problem beim Schritt „${step}“. Wiederholung ${attempt + 1} von ${delays.length} in ${seconds} s.`;
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        retryStatus.value = `Wiederhole Schritt „${step}“ (${attempt + 1} von ${delays.length})...`;
      }
    }
  };

  /** Runs the authenticated announcement, media upload and confirmation steps. */
  const performUpload = async (largeBlob, thumbBlob, lastModifiedDate, picture = {}) => {
    const gameId = picture.gameId || checkInStore.gameId;
    const teamId = picture.teamId || checkInStore.team.uuid;
    uploadSuccess.value = false;

    let step = 'Bild-Ankündigung';
    try {
      const challengeAuthToken = picture.challengeId ? await getAuthToken() : null;
      if (!isChallengeSubmissionOpen(picture)) {
        return false;
      }
      const info = await retryStep(step, async callback => {
        announcePicture(gameId, teamId, {
          authToken: challengeAuthToken || await getAuthToken(),
          lastModifiedDate,
          propertyId: picture.propertyId !== undefined ? picture.propertyId : selectedProperty.value,
          challengeId: picture.challengeId,
          contentType: largeBlob.type || 'image/jpeg',
          position: picture.position
        }, callback);
      });

      step = 'Upload des Hauptbildes';
      await retryStep(step, callback => uploadPicture(info.uploadUrl, largeBlob, callback));

      step = 'Upload des Thumbnails';
      await retryStep(step, callback => uploadPicture(info.thumbnailUrl, thumbBlob, callback));

      step = 'Abschluss des Uploads';
      const data = await retryStep(step, callback => confirmPicture(info.id, {position: picture.position}, callback));

      console.log('Upload complete', data);
      uploadSuccess.value = true;
      uploadedThumbnailUrl.value = data.thumbnail;
      toast.add({severity: 'success', summary: 'Erfolg', detail: 'Datei erfolgreich hochgeladen', life: 5000});
      await refreshChallengeContributions(picture, gameId, teamId);
      picBucketStore.fetchPictures({gameId, teamId});
      return true;
    }
    catch (err) {
      handleError(`Problem beim Schritt „${step}“`, err);
      return false;
    }
  };

  /** Reports upload errors while preserving any locally saved copy for retry. */
  const handleError = (infoText, err, saved = true) => {
    console.error(infoText, err);
    toast.add({
      severity: 'error',
      summary: 'Upload fehlgeschlagen',
      detail: `${infoText}: ${err.message || err}.${saved ? ' Die Datei bleibt lokal gespeichert und kann später erneut hochgeladen werden.' : ' Bitte versuche es erneut oder sichere die Datei auf Deinem Gerät.'}`,
      life: 5000
    });
  };

  return {
    isUploading,
    uploadSuccess,
    uploadedThumbnailUrl,
    retryStatus,
    selectedProperty,
    propertyDialogVisible,
    pendingFile,
    pendingPictures,
    nearestProperties,
    uploadPendingPictures,
    onFileSelect,
    confirmPropertySelection,
    performUpload
  };
};