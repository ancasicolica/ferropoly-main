<template>
  <section class="contribution-editor">
    <h2>Beitrag von {{ teamName }}</h2>
    <p v-if="contribution.reviewRequired()" class="review-status">
      <i class="pi pi-exclamation-triangle" aria-hidden="true"></i> Beurteilung erforderlich
    </p>
    <div v-for="(entry, index) in contribution.contributions" :key="entry._id ?? index" class="detail-entry">
      <p v-if="entry.timestamp">{{ formatDate(entry.timestamp) }}</p>
      <p v-if="entry.text" class="text">{{ entry.text }}</p>
      <template v-if="entry.picBucketId">
        <template v-if="pictureFor(entry.picBucketId)?.url">
          <video v-if="pictureFor(entry.picBucketId).contentType?.startsWith('video/')"
                 :src="pictureFor(entry.picBucketId).url" controls playsinline class="media" />
          <button v-else type="button" class="picture-button" aria-label="Bild vergrössern"
                  @click="selectedPicture = pictureFor(entry.picBucketId)">
            <img :src="pictureFor(entry.picBucketId).thumbnail || pictureFor(entry.picBucketId).url"
                 alt="Hochgeladenes Challenge-Bild" class="media" />
          </button>
        </template>
        <p v-else>Medium ist noch nicht verfügbar.</p>
      </template>
    </div>
    <section v-if="contribution.review?.length">
      <h3>Beurteilung</h3>
      <div v-for="(review, index) in contribution.review" :key="review._id ?? index" class="detail-entry">
        <p>{{ review.accomplished ? 'Erfüllt' : 'Nicht erfüllt' }} – {{ formatAmount(review.reward) }}</p>
        <p v-if="review.comment" class="text">{{ review.comment }}</p>
      </div>
    </section>
    <div class="actions">
      <button type="button" @click="$emit('close')">Speichern</button>
      <button type="button" @click="$emit('close')">Abbrechen</button>
    </div>
    <PicturePreview :visible="!!selectedPicture" :src="selectedPicture?.url" alt="Hochgeladenes Challenge-Bild"
                    @update:visible="!$event && (selectedPicture = null)" />
  </section>
</template>

<script setup>
import {ref} from 'vue';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import PicturePreview from '../../../../lib/components/pictures/PicturePreview.vue';

defineProps({contribution: {type: Object, required: true}, teamName: {type: String, required: true}});
defineEmits(['close']);

const picBucketStore = usePicBucketStore();
const selectedPicture = ref(null);
const pictureFor = id => picBucketStore.pictures.find(picture => picture._id === id);
const formatDate = value => {
  const date = value == null ? null : new Date(value);
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('de-CH', {dateStyle: 'short', timeStyle: 'short'}).format(date) : '–';
};
const formatAmount = value => value == null ? '–' : `${new Intl.NumberFormat('de-CH').format(value)} Fr.`;
</script>

<style scoped lang="scss">
h2 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
.review-status { display: block; margin-top: 0.5rem; color: #92400e; font-weight: 700; }
.detail-entry { border-bottom: 1px solid #d1d5db; padding: 0.75rem 0; }
.media { max-width: 100%; max-height: 65vh; }
.picture-button { cursor: zoom-in; }
.actions { display: flex; gap: 0.75rem; margin-top: 1rem; }
.actions button { padding: 0.5rem 1rem; border: 1px solid #9ca3af; border-radius: 0.25rem; }
</style>