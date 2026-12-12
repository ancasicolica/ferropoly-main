<!---
  A single challenge for the Checkin
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 24.11.2026
-->

<template>
  <article class="challenge-card">
    <h2 class="challenge-title">{{ challenge.title }}</h2>
    <div class="challenge-description" v-html="challenge.description"></div>

    <dl class="challenge-details">
      <div class="detail">
        <dt>Start</dt>
        <dd>{{ formatGameTime(challenge.schedule.start) }}</dd>
      </div>
      <div class="detail">
        <dt>Ende</dt>
        <dd>{{ formatGameTime(challenge.schedule.end) }} <span class="relative-time">({{ formatTimestampAsAgo(challenge.schedule.end) }})</span></dd>
      </div>
      <div class="detail">
        <dt>Belohnung bei Erfüllung</dt>
        <dd v-if="challenge.reward.min === challenge.reward.max">{{ formatPrice(challenge.reward.min) }}</dd>
        <dd v-else>{{ formatPrice(challenge.reward.min) }} - {{ formatPrice(challenge.reward.max) }}</dd>
      </div>
      <div class="detail">
        <dt>Beweis einreichen durch</dt>
        <dd class="proof-options">
          <span v-if="challenge.proof.picture">Bild oder Video</span>
          <span v-if="challenge.proof.text">Text</span>
          <span v-if="challenge.proof.call">Anruf</span>
        </dd>
      </div>
    </dl>
    <div v-if="challenge.proof.picture" class="flex flex-col gap-2 mt-4">
      <template v-if="gameplayStore.gameActive">
        <FileUpload mode="basic" accept="image/*" :pt="{input: {capture: 'environment'}}"
                    :max-file-size="10000000" :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Foto aufnehmen" @select="uploadPicture">
          <template #chooseicon><FontAwesomeIcon :icon="faCamera" /></template>
        </FileUpload>
        <FileUpload mode="basic" accept="video/mp4,video/quicktime,video/webm" :max-file-size="100000000"
                    :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Video auswählen (max. 100 MB)" @select="uploadPicture" />
        <FileUpload mode="basic" accept="image/*" :max-file-size="10000000"
                    :disabled="!checkInUpload || checkInUpload.isUploading"
                    auto custom-upload choose-label="Bild auswählen" @select="uploadPicture">
          <template #chooseicon><FontAwesomeIcon :icon="faImage" /></template>
        </FileUpload>
        <p v-if="checkInUpload?.isUploading" role="status">{{ checkInUpload.retryStatus || 'Datei wird verarbeitet und hochgeladen...' }}</p>
      </template>
      <p v-else>Bilder und Videos können nur während dem Spiel hochgeladen werden.</p>
      <div v-if="challengePictures.length" class="challenge-pictures">
        <div class="detail">
          <dt>Bereits hochgeladene Bilder und Videos</dt>
          <dd>
            <button v-for="picture in challengePictures" :key="picture._id" type="button"
                    class="challenge-picture" :aria-label="picture.contentType?.startsWith('video/') ? 'Video abspielen' : 'Bild vergrössern'" @click="selectedPicture = picture">
              <img :src="picture.thumbnail" alt="Challenge-Bild" loading="lazy" />
              <span v-if="picture.contentType?.startsWith('video/')">▶ Video</span>
            </button>
          </dd>
        </div>
      </div>
      <Dialog v-if="selectedPicture?.contentType?.startsWith('video/')" :visible="true" modal header="Video"
              @update:visible="selectedPicture = null">
        <video :src="selectedPicture.url" controls playsinline style="max-width: 90vw; max-height: 75vh" />
      </Dialog>
      <PicturePreview v-else-if="selectedPicture" :visible="!!selectedPicture" :src="selectedPicture.url"
                      alt="Challenge-Bild" @update:visible="selectedPicture = null" />
    </div>
  </article>
</template>

<script setup>
import {Challenge} from '../../../../common/lib/Challenge';
import {formatGameTime, formatPrice, formatTimestampAsAgo} from '../../../../common/lib/formatters';
import {computed, inject, ref} from 'vue';
import FileUpload from 'primevue/fileupload';
import Dialog from 'primevue/dialog';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import {faCamera, faImage} from '@fortawesome/free-solid-svg-icons';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import PicturePreview from '../../../../lib/components/pictures/PicturePreview.vue';

const props = defineProps({
  challenge: {
    type:     Object,
    required: true,
    default:  () => {
      return new Challenge();
    }
  }
});

const checkInUpload = inject('checkInUpload');
const gameplayStore = useGameplayStore();
const picBucketStore = usePicBucketStore();
const selectedPicture = ref(null);
const challengePictures = computed(() => picBucketStore.pictures.filter(picture =>
  picture.challengeId && picture.challengeId === props.challenge._id));
const uploadPicture = event => checkInUpload.value?.onFileSelect(event, props.challenge._id);

</script>

<style scoped lang="scss">
.challenge-card {
  margin-bottom: 1rem;
  padding: 1.25rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  background: white;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.challenge-title {
  margin: 0 0 0.75rem;
}

.challenge-description {
  overflow-wrap: anywhere;
}

.challenge-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 1rem;
  margin: 1rem 0 0;
  padding-top: 1rem;
  border-top: 1px solid #e2e8f0;
}

.detail {
  min-width: 0;

  dt {
    color: #475569;
    font-size: 0.875rem;
    font-weight: 600;
  }

  dd {
    margin: 0.25rem 0 0;
    overflow-wrap: anywhere;
  }
}

.relative-time {
  color: #475569;
}

.challenge-pictures {
  width: 100%;

  dd {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    gap: 0.5rem;
  }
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

.proof-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;

  span {
    padding: 0.125rem 0.5rem;
    border-radius: 0.25rem;
    background: #e7f3f8;
  }
}
</style>
