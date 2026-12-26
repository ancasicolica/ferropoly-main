<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 22.12.2025
-->

<template>
  <div>
    <Toast />
    <div v-if="picture">
      <h4>Bildinfos</h4>
      <compact-info title="Team">
        {{ picture.teamName }}
      </compact-info>
      <compact-info title="Upload-Zeitpunkt">
        {{ formatDateTime(picture.timestamp) }}
      </compact-info>
      <compact-info title="Dateidatum">
        {{ formatDateTime(picture.lastModifiedDate) }}
        <div v-if="oldPicWarningActive">
          <FontAwesomeIcon
              class="warning"
              :icon="faTriangleExclamation"
          />
          Dieses Bild sollte überprüft werden: das Dateidatum und Aufnahme- oder Uploaddatum unterscheiden sich deutlich.
        </div>
      </compact-info>
      <compact-info
          v-if="exifData?.captureDate"
          title="Aufnahmedatum"
      >
        {{ formatDateTime(exifData.captureDate) }}
        <div v-if="captureDateDifferenceMinutes !== null">
          Unterschied zum Dateidatum: {{ formattedCaptureDateDifference }}
        </div>
      </compact-info>
      <compact-info
          v-if="hasValidPosition(picture.position)"
          title="Position bei Upload (GPS)"
      >
        <a
            :href="mapUrl"
            target="_blank"
        >
          <FontAwesomeIcon :icon="faArrowUpRightFromSquare" />
          {{ formatPosition(picture.position) }}
        </a>
      </compact-info>
      <compact-info
          v-if="hasValidPosition(exifData?.position)"
          title="GPS Position des Bildes"
      >
        <a
            :href="imageMapUrl"
            target="_blank"
        >
          <FontAwesomeIcon :icon="faArrowUpRightFromSquare" />
          {{ formatExifPosition(exifData.position) }}
        </a>
        <div v-if="gpsDistanceInKm !== null">
          Abweichung zum Upload: {{ gpsDistanceInKm.toFixed(2) }} km
        </div>
      </compact-info>
      <compact-info
          v-if="address"
          title="Adresse bei Upload"
      >
        {{ address }}
      </compact-info>
      <compact-info
          v-if="!readOnly"
          title="Bild einem Ort zuweisen"
      >
        <Select
            v-model="picBucketStore.activePicturePropertyId"
            :options="selectOptions"
            show-clear
            fluid
            option-label="location.name"
            option-value="uuid"
            editable
            @update:model-value="onLocationChange"
        />
        <div> {{ assignedProperty }}</div>
      </compact-info>
      <compact-info
          v-else
          title="Dem Bild zugewiesenes Ort"
      >
        {{ picture.locationName }}
      </compact-info>
      <compact-info
          v-if="!readOnly"
          title="Admin-Tools"
      >
        <div>
          <Checkbox
              v-model="picBucketStore.activePictureHidden"
              binary
              input-id="hidden"
              @update:model-value="onHiddenChanged"
          />
          <label
              for="hidden"
              class="ml-2"
          >
            Bild ausblenden
          </label>
        </div>
      </compact-info>
    </div>
    <div v-else>
      Um Infos zu einem Bild zu erhalten, clicke auf den Titel des Bildes (Zeitpunkt und Teamname).
    </div>
  </div>
</template>

<script setup>
import CompactInfo from '../CompactInfo.vue';
import Select from 'primevue/select';
import Checkbox from 'primevue/checkbox';
import {formatDateTime, formatPosition} from '../../../common/lib/formatters';
import {computed, ref} from 'vue';
import {usePropertyStore} from '../../store/PropertyStore';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import {faArrowUpRightFromSquare, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {usePicBucketStore} from '../../store/PicBucketStore';
import {useToast} from 'primevue/usetoast';
import Toast from 'primevue/toast';
import {formatExifPosition, getExifCaptureDateDifferenceMinutes, getGpsDistanceInKm, getLocationText, hasValidPosition, pictureTooOldWarningActive} from '../../pictureLib';

const props = defineProps({
  picture:  {
    type:     [Object, null],
    required: true,
    default:  null
  },
  readOnly: {
    type:     Boolean,
    required: false,
    default:  true
  }
});

const toast = useToast();

const propertyStore    = usePropertyStore();
const picBucketStore   = usePicBucketStore();
const assignedProperty = ref(null);
const exifData = computed(() => props.readOnly ? null : props.picture?.exif || null);

const mapUrl = computed(() => {
  const position = props.picture?.position;
  return hasValidPosition(position) ? `https://maps.google.com?q=${position.lat},${position.lng}` : '';
});

const imageMapUrl = computed(() => {
  const position = exifData.value?.position;
  return hasValidPosition(position) ? `https://maps.google.com?q=${position.lat},${position.lng}` : '';
});

const captureDateDifferenceMinutes = computed(() => getExifCaptureDateDifferenceMinutes(
  exifData.value?.captureDate,
  props.picture?.lastModifiedDate
));

const formattedCaptureDateDifference = computed(() => {
  const minutes = captureDateDifferenceMinutes.value;
  if (minutes === null) {
    return null;
  }

  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainingMinutes = minutes % 60;
  const parts = [];

  if (days > 0) {
    parts.push(`${days} ${days === 1 ? 'Tag' : 'Tage'}`);
  }
  if (hours > 0) {
    parts.push(`${hours} ${hours === 1 ? 'Stunde' : 'Stunden'}`);
  }
  parts.push(`${remainingMinutes} ${remainingMinutes === 1 ? 'Minute' : 'Minuten'}`);

  return parts.join(', ');
});

const gpsDistanceInKm = computed(() => getGpsDistanceInKm(exifData.value?.position, props.picture?.position));

const selectOptions = computed(() => {
  return [...propertyStore.properties.values()].sort((a, b) => a.searchText < b.searchText ? -1 : 1);
});

const address = computed(() => {
  return getLocationText(props.picture);
})

const oldPicWarningActive = computed(() => {
  return pictureTooOldWarningActive(props.picture);
})

const onHiddenChanged = async function() {
  const result = await picBucketStore.setHiddenStatus(props.picture, picBucketStore.activePictureHidden);
  if (result.success) {
    toast.add({severity: 'success', summary: result.message, life: 3000});
  } else if (result.success === null) {
    // nothing to do, pending
  } else {
    toast.add({severity: 'error', summary: result.message, life: 10000});
  }
}

const onLocationChange = async function () {
  const result = await picBucketStore.assignProperty(props.picture, picBucketStore.activePicturePropertyId);
  if (result.success) {
    toast.add({severity: 'success', summary: result.message, life: 3000});
  } else if (result.success === null) {
    // nothing to do, pending
  } else {
    toast.add({severity: 'error', summary: result.message, life: 10000});
  }
};

</script>

<style scoped lang="scss">
.warning {
  color: orange;
}
</style>
