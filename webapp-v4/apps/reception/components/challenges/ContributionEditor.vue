<template>
  <section class="contribution-editor">
    <h2>Beitrag von {{ teamName }}</h2>
    <Message v-if="contribution.previouslyRejected" severity="info">
      Dieser Beitrag wurde vorgängig abgelehnt, bitte neu beurteilen
    </Message>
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
    <section v-if="contribution.review">
      <h3>Beurteilung</h3>
      <div class="detail-entry">
        <p>Beurteilt am: {{ formatDate(contribution.review.timestamp) }}</p>
        <p>{{ contribution.review.accomplished ? 'Erfüllt' : 'Nicht erfüllt' }} – {{ formatAmount(contribution.review.reward) }}</p>
        <p v-if="contribution.review.comment" class="text">{{ contribution.review.comment }}</p>
      </div>
    </section>
    <section v-if="canReview" class="review-form">
      <h3>Beitrag bewerten</h3>
      <ul>
        <li v-for="proof in proofStatus" :key="proof.label">
          <i :class="proof.fulfilled ? 'pi pi-check-circle fulfilled' : 'pi pi-times-circle missing'" aria-hidden="true"></i>
          {{ proof.label }}: {{ proof.fulfilled ? 'vorhanden' : 'nicht vorhanden' }}
        </li>
      </ul>
      <fieldset>
        <legend>Bewertung</legend>
        <label><input v-model="accomplished" type="radio" :value="false" /> Nicht erfüllt</label>
        <label><input v-model="accomplished" type="radio" :value="true" /> Erfüllt</label>
      </fieldset>
      <label for="review-comment">Kommentar {{ commentRequired ? '(mindestens 20 Zeichen)' : '(optional)' }}</label>
      <Textarea id="review-comment" v-model="comment" rows="3" :invalid="!commentValid"
                :placeholder="commentPlaceholder" :aria-required="commentRequired"
                :aria-invalid="!commentValid" aria-describedby="review-comment-status" />
      <small id="review-comment-status" :class="commentValid ? 'fulfilled' : 'missing'" aria-live="polite">
        {{ commentValid ? 'Kommentar gültig' : 'Bitte mindestens 20 Zeichen eingeben.' }}
      </small>
      <div v-if="accomplished === true">
        <label for="review-reward">Belohnung: {{ formatAmount(reward) }}</label>
        <div v-if="rewardMin < rewardMax" class="reward-slider">
          <Slider id="review-reward" v-model="reward" :min="rewardMin" :max="rewardMax" :step="1000" />
        </div>
      </div>
      <p v-if="validationError" role="alert" class="missing">{{ validationError }}</p>
      <p v-if="saveError" role="alert" class="missing">{{ saveError }}</p>
    </section>
    <div class="actions">
      <Button v-if="!canReview" type="button" label="Zurück" severity="secondary" @click="$emit('close')" />
      <template v-else>
        <Button type="button" label="Speichern" severity="primary" :disabled="saving || !commentValid" @click="save" />
        <Button type="button" label="Abbrechen" severity="secondary" :disabled="saving" @click="$emit('close')" />
      </template>
    </div>
    <PicturePreview :visible="!!selectedPicture" :src="selectedPicture?.url" alt="Hochgeladenes Challenge-Bild"
                    @update:visible="!$event && (selectedPicture = null)" />
  </section>
</template>

<script setup>
import {computed, ref} from 'vue';
import Button from 'primevue/button';
import Message from 'primevue/message';
import Slider from 'primevue/slider';
import Textarea from 'primevue/textarea';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import PicturePreview from '../../../../lib/components/pictures/PicturePreview.vue';

const props = defineProps({contribution: {type: Object, required: true}, challenge: {type: Object, required: true},
  teamName: {type: String, required: true}, saving: {type: Boolean, default: false}, saveError: {type: String, default: ''}});
const emit = defineEmits(['close', 'save']);

const picBucketStore = usePicBucketStore();
const selectedPicture = ref(null);
const pictureFor = id => picBucketStore.pictures.find(picture => picture._id === id);
const formatDate = value => {
  const date = value == null ? null : new Date(value);
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('de-CH', {dateStyle: 'short', timeStyle: 'short'}).format(date) : '–';
};
const formatAmount = value => value == null ? '–' : `${new Intl.NumberFormat('de-CH').format(value)} Fr.`;
const canReview = computed(() => props.contribution.review?.accomplished !== true);
const existingReview = props.contribution.review;
const replacingRejectedReview = existingReview?.accomplished === false;
const accomplished = ref(replacingRejectedReview ? null : (existingReview?.accomplished ?? null));
const comment = ref(replacingRejectedReview ? '' : (existingReview?.comment ?? ''));
const rewardMin = props.challenge.reward?.min ?? 0;
const rewardMax = props.challenge.reward?.max ?? rewardMin;
const reward = ref(rewardMax);
const commentRequired = computed(() => accomplished.value === false || (accomplished.value === true && reward.value < rewardMax));
const commentValid = computed(() => !commentRequired.value || comment.value.trim().length >= 20);
const commentPlaceholder = computed(() => {
  if (accomplished.value === false) return 'Begründe, weshalb die Challenge nicht erfüllt ist';
  if (accomplished.value === true && reward.value < rewardMax) return 'Begründe, weshalb nicht der Maximalbetrag bezahlt wird';
  return '';
});
const validationError = ref('');
const proofStatus = computed(() => {
  const entries = props.contribution.contributions || [];
  const mediaTypes = entries.map(entry => entry.picBucketId && pictureFor(entry.picBucketId)?.contentType);
  return [
    {key: 'picture', label: 'Foto', fulfilled: mediaTypes.some(type => type?.startsWith('image/'))},
    {key: 'video', label: 'Video', fulfilled: mediaTypes.some(type => type?.startsWith('video/'))},
    {key: 'text', label: 'Text', fulfilled: entries.some(entry => !!entry.text?.trim())}
  ].filter(item => props.challenge.proof?.[item.key]);
});
function save() {
  if (!canReview.value) return;
  validationError.value = '';
  if (accomplished.value === null) {
    validationError.value = 'Bitte eine Bewertung auswählen.';
  } else if (!commentValid.value) {
    validationError.value = 'Bitte eine Begründung mit mindestens 20 Zeichen eingeben.';
  } else {
    emit('save', {accomplished: accomplished.value, comment: comment.value.trim(), reward: accomplished.value ? reward.value : 0});
  }
}
</script>

<style scoped lang="scss">
h2 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
.review-status { display: block; margin-top: 0.5rem; color: #92400e; font-weight: 700; }
.detail-entry { border-bottom: 1px solid #d1d5db; padding: 0.75rem 0; }
.media { max-width: 100%; max-height: 65vh; }
.picture-button { cursor: zoom-in; }
.actions { display: flex; gap: 0.75rem; margin-top: 1rem; }
.review-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; margin-top: 1rem; }
.review-form ul { list-style: none; padding: 0; margin: 0; }
.review-form fieldset label { margin-right: 1rem; }
.review-form textarea { box-sizing: border-box; width: 100%; }
.reward-slider { padding: 0.75rem; }
.fulfilled { color: #15803d; }
.missing { color: #b91c1c; }
</style>