<!---
  The upload and view of uploaded pictures and videos in context of the challenge
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 12.12.2026
-->
<template>
  <div v-if="challenge.proof.picture || challenge.proof.video" class="challenge-picture-content">
    <div v-if="canContribute" class="challenge-picture-actions flex flex-col gap-2 mt-4">
      <template v-if="gameplayStore.gameActive">
        <FileUpload v-if="challenge.proof.picture" mode="basic" accept="image/*" :pt="{input: {capture: 'environment'}}"
                    :max-file-size="10000000" invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."
                    :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Foto aufnehmen" @select="uploadPicture($event, 'picture')">
          <template #chooseicon><FontAwesomeIcon :icon="faCamera" /></template>
        </FileUpload>
        <FileUpload v-if="challenge.proof.video" mode="basic" accept="video/mp4,video/quicktime,video/webm" :max-file-size="250000000"
                    invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."
                    :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Video auswählen (max. 250 MB)" @select="uploadPicture($event, 'video')" />
        <FileUpload v-if="challenge.proof.picture" mode="basic" accept="image/*" :max-file-size="10000000"
                    invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."
                    :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Bild auswählen" @select="uploadPicture($event, 'picture')">
          <template #chooseicon><FontAwesomeIcon :icon="faImage" /></template>
        </FileUpload>
        <p v-if="checkInUpload?.isUploading" role="status">
          {{ checkInUpload.retryStatus || 'Datei wird verarbeitet und hochgeladen...' }}
        </p>
      </template>
      <p v-else>Bilder und Videos können nur während dem Spiel hochgeladen werden.</p>
    </div>
    <section v-if="challengePictures.length" class="challenge-pictures">
      <h3>Bereits hochgeladene Bilder und Videos</h3>
      <div class="challenge-picture-grid">
        <button v-for="picture in challengePictures" :key="picture._id" type="button"
                class="challenge-picture"
                :aria-label="picture.contentType?.startsWith('video/') ? 'Video abspielen' : 'Bild vergrössern'"
                @click="selectedPicture = picture">
          <img :src="picture.thumbnail" alt="Challenge-Bild" loading="lazy" />
          <span v-if="picture.contentType?.startsWith('video/')">▶ Video</span>
        </button>
      </div>
    </section>
    <Dialog v-if="selectedPicture?.contentType?.startsWith('video/')" :visible="true" modal header="Video"
            @update:visible="selectedPicture = null">
      <video :src="selectedPicture.url" controls playsinline style="max-width: 90vw; max-height: 75vh" />
    </Dialog>
    <PicturePreview v-else-if="selectedPicture" :visible="!!selectedPicture" :src="selectedPicture.url"
                    alt="Challenge-Bild" @update:visible="selectedPicture = null" />
  </div>
</template>

<script setup>
import {computed, inject, ref} from 'vue';
import FileUpload from 'primevue/fileupload';
import Dialog from 'primevue/dialog';
import {useToast} from 'primevue/usetoast';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import {faCamera, faImage} from '@fortawesome/free-solid-svg-icons';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import PicturePreview from '../../../../lib/components/pictures/PicturePreview.vue';

const props = defineProps({
  challenge: {
    type:     Object,
    required: true
  },
  canContribute: {
    type:    Boolean,
    default: true
  }
});

const checkInUpload = inject('checkInUpload');
const gameplayStore = useGameplayStore();
const picBucketStore = usePicBucketStore();
const toast = useToast();
const selectedPicture = ref(null);
const challengePictures = computed(() => picBucketStore.pictures.filter(picture =>
  picture.challengeId && picture.challengeId === props.challenge._id));
const uploadPicture = (event, mediaType) => {
  if (!props.canContribute || !gameplayStore.gameActive) {
    return;
  }
  const file = event.files?.[0];
  const validType = mediaType === 'picture' ? file?.type?.startsWith('image/') :
    mediaType === 'video' && ['video/mp4', 'video/quicktime', 'video/webm'].includes(file?.type);
  if (!props.challenge.proof[mediaType] || !validType || event.files.length !== 1 ||
      file.size > (mediaType === 'picture' ? 10000000 : 250000000)) {
    toast.add({severity: 'error', summary: 'Ungültige Datei', detail: 'Dieser Dateityp ist für den Nachweis nicht zugelassen.', life: 5000});
    return;
  }
  checkInUpload.value?.onFileSelect(event, props.challenge._id, props.challenge.schedule?.end);
};
</script>

<style scoped lang="scss">
.challenge-picture-actions :deep(.p-button) {
  width: 100%;
  justify-content: center;
}

.challenge-pictures {
  margin-top: 1.5rem;
}

.challenge-picture-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 0.5rem;
}

.challenge-picture {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;

  img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: 0.25rem;
  }
}
</style>
