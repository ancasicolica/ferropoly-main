<!---
  Handles a specific challenge in the reception
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div>
    <div v-if="!challengesStore.currentChallenge">Wähle eine Challenge aus!</div>
    <div v-else class="challenge-handler">
      <h1>{{ challenge.title }}</h1>
      <ChallengeOverview :challenge="challenge" />
      <section>
        <h2>Beiträge</h2>
        <p v-if="!challenge.contributions?.length">Noch keine Beiträge vorhanden.</p>
        <div v-else class="contribution-grid">
          <ContributionCard v-for="(contribution, index) in challenge.contributions" :key="contribution._id ?? index"
                            :contribution="contribution" :team-name="teamName(contribution.teamId)"
                            @click="selectedId = contribution._id" />
        </div>
      </section>
      <Dialog :visible="!!selectedContribution" modal :header="selectedContribution ? teamName(selectedContribution.teamId) : 'Beitrag'"
              :style="{width: 'min(48rem, 95vw)'}" @update:visible="selectedId = null">
        <div v-if="selectedContribution">
          <p v-if="selectedContribution.reviewRequired()" class="review-status">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i> Beurteilung erforderlich
          </p>
          <div v-for="(entry, index) in selectedContribution.contributions" :key="entry._id ?? index" class="detail-entry">
            <p v-if="entry.timestamp">{{ formatDate(entry.timestamp) }}</p>
            <p v-if="entry.text" class="text">{{ entry.text }}</p>
            <template v-if="entry.picBucketId">
              <template v-if="pictureFor(entry.picBucketId)?.url">
                <video v-if="pictureFor(entry.picBucketId).contentType?.startsWith('video/')"
                       :src="pictureFor(entry.picBucketId).url" controls playsinline class="media" />
                <img v-else :src="pictureFor(entry.picBucketId).url" alt="Hochgeladenes Challenge-Bild" class="media" />
              </template>
              <p v-else>Medium ist noch nicht verfügbar.</p>
            </template>
          </div>
          <section v-if="selectedContribution.review?.length">
            <h3>Beurteilung</h3>
            <div v-for="(review, index) in selectedContribution.review" :key="review._id ?? index" class="detail-entry">
              <p>{{ review.accomplished ? 'Erfüllt' : 'Nicht erfüllt' }} – {{ formatAmount(review.reward) }}</p>
              <p v-if="review.comment" class="text">{{ review.comment }}</p>
            </div>
          </section>
        </div>
      </Dialog>
    </div>
  </div>
</template>

<script setup>

import {useChallengesStore} from '../../../../common/store/challengesStore';
import {useTeamsStore} from '../../../../lib/store/TeamsStore';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import {computed, ref, watch} from 'vue';
import Dialog from 'primevue/dialog';
import ChallengeOverview from './ChallengeOverview.vue';
import ContributionCard from './ContributionCard.vue';

const challengesStore = useChallengesStore();
const teamsStore = useTeamsStore();
const picBucketStore = usePicBucketStore();
const selectedId = ref(null);
const challenge = computed(() => challengesStore.currentChallenge);
const selectedContribution = computed(() => challenge.value?.contributions?.find(item => item._id === selectedId.value));
watch(challenge, () => { selectedId.value = null; });

const teamName = id => teamsStore.idToTeamName(id) || `Team ${id}`;
const pictureFor = id => picBucketStore.pictures.find(picture => picture._id === id);
const formatDate = value => {
  const date = value == null ? null : new Date(value);
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('de-CH', {dateStyle: 'short', timeStyle: 'short'}).format(date) : '–';
};
const formatAmount = value => value == null ? '–' : `${new Intl.NumberFormat('de-CH').format(value)} Fr.`;

</script>

<style scoped lang="scss">
.challenge-handler { padding-bottom: 2rem; }
h2 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
.contribution-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; }
.review-status { display: block; margin-top: 0.5rem; }
.review-status { color: #92400e; font-weight: 700; }
.detail-entry { border-bottom: 1px solid #d1d5db; padding: 0.75rem 0; }
.media { max-width: 100%; max-height: 65vh; }

</style>
