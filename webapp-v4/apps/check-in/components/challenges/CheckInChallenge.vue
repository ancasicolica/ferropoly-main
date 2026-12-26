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
      <div class="detail mb-3">
        <dt>Beweis einreichen durch</dt>
        <dd class="proof-options">
          <span v-if="challenge.proof.picture">Bild</span>
          <span v-if="challenge.proof.video">Video</span>
          <span v-if="challenge.proof.text">Text</span>
          <span v-if="challenge.proof.call">Anruf</span>
        </dd>
      </div>
    </dl>
    <Message v-if="isChallengeEnded && !isChallengeAccomplished" severity="warn">
      Es können keine neuen Beiträge mehr eingereicht werden. Bereits gespeicherte Bilder werden noch hochgeladen.
    </Message>
    <Message v-if="isChallengeAccomplished" severity="success">
      Die Challenge wurde erfüllt. Belohnung: {{ formatPrice(accomplishedReward) }}
      <div v-if="reviewComment">
      Mitteilung der Spielleitung: {{ reviewComment }}
      </div>
    </Message>
    <Message v-if="isChallengeRejected" severity="warn">
      Euer Beitrag wurde abgelehnt, Mitteilung der Spielleitung: {{ reviewComment }}
    </Message>
    <Message v-if="hasContributionPendingReview" severity="info">
      Dein Beitrag zur Challenge ist der Zentrale übermittelt und in Prüfung.
    </Message>
    <CheckInChallengeTextForm v-if="isWithinChallengePeriod && !isChallengeAccomplished" v-model="textContribution" :challenge="challenge" :is-submitting="isSubmittingText"
                              :error="textContributionError" @submit="submitTextContribution" />
    <CheckInChallengePictures :challenge="challenge" :can-contribute="isWithinChallengePeriod && !isChallengeAccomplished" />
    <CheckInChallengeTextList v-if="challenge.proof.text" :contributions="challengeContributions" />
  </article>
</template>

<script setup>
import {Challenge} from '../../../../common/lib/Challenge';
import {formatGameTime, formatPrice, formatTimestampAsAgo} from '../../../../common/lib/formatters';
import {computed, onMounted, onUnmounted, ref} from 'vue';
import axios from 'axios';
import {useToast} from 'primevue/usetoast';
import Message from 'primevue/message';
import {useCheckInStore} from '../../store/CheckInStore';
import {useChallengesStore} from '../../../../common/store/challengesStore';
import {ChallengeContribution} from '../../../../common/lib/ChallengeContribution';
import {getAuthToken} from '../../../../common/adapters/authToken';
import CheckInChallengeTextForm from './CheckInChallengeTextForm.vue';
import CheckInChallengePictures from './CheckInChallengePictures.vue';
import CheckInChallengeTextList from './CheckInChallengeTextList.vue';

const props = defineProps({
  challenge: {
    type:     Object,
    required: true,
    default:  () => {
      return new Challenge();
    }
  }
});

const checkInStore = useCheckInStore();
const challengesStore = useChallengesStore();
const toast = useToast();
const textContribution = ref('');
const challengeContributions = computed(() => (props.challenge.contributions || [])
  .flatMap(challengeContribution => challengeContribution.contributions || []));
const isChallengeAccomplished = computed(() => (props.challenge.contributions || [])
  .some(challengeContribution => challengeContribution.review?.accomplished === true));
const accomplishedReward = computed(() => (props.challenge.contributions || [])
  .find(challengeContribution => challengeContribution.review?.accomplished === true)?.review?.reward);
const reviewComment = computed(() => (props.challenge.contributions || [])
  .find(challengeContribution => challengeContribution.review?.comment.length > 0)?.review?.comment);
const isChallengeRejected = computed(() => (props.challenge.contributions || [])
  .some(challengeContribution => challengeContribution.review?.accomplished === false));
const hasContributionPendingReview = computed(() => (props.challenge.contributions || [])
  .some(challengeContribution => !challengeContribution.review && challengeContribution.contributions?.length > 0));
const isSubmittingText = ref(false);
const textContributionError = ref('');
const currentTime = ref(Date.now());
const isWithinChallengePeriod = computed(() => {
  const startValue = props.challenge.schedule?.start;
  const endValue = props.challenge.schedule?.end;
  if (!startValue || !endValue) {
    return false;
  }
  const start = new Date(startValue).getTime();
  const end = new Date(endValue).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && currentTime.value >= start && currentTime.value <= end;
});
const isChallengeEnded = computed(() => {
  const endValue = props.challenge.schedule?.end;
  if (!endValue) {
    return false;
  }
  const end = new Date(endValue).getTime();
  return Number.isFinite(end) && currentTime.value > end;
});

/** Loads this team's contributions for the challenge and updates the challenge in the store. */
async function fetchChallengeContributions() {
  if (props.challenge.teamContributionsLoaded) {
    return;
  }
  const gameId = challengesStore.gameId;
  const teamId = checkInStore.team?.uuid;
  if (!gameId || !teamId || !props.challenge._id) {
    return;
  }
  try {
    const contributions = await challengesStore.loadContributions({challengeId: props.challenge._id, teamId});
    props.challenge.contributions = contributions;
    props.challenge.teamContributionsLoaded = true;
  }
  catch (err) {
    textContributionError.value = err.response?.data?.message || 'Die übermittelten Texte konnten nicht geladen werden.';
  }
}

async function submitTextContribution() {
  const text = textContribution.value.trim();
  const gameId = challengesStore.gameId;
  const teamId = checkInStore.team?.uuid;
  if (!isWithinChallengePeriod.value || !text || !gameId || !teamId || isSubmittingText.value) {
    return;
  }

  isSubmittingText.value = true;
  textContributionError.value = '';
  try {
    const authToken = await getAuthToken();
    if (!isWithinChallengePeriod.value) {
      return;
    }
    const response = await axios.post(`/challengeContribute/${encodeURIComponent(gameId)}`, {
      authToken,
      challengeId: props.challenge._id,
      teamId,
      text
    });
    const teamContribution = new ChallengeContribution(response.data);
    const existingIndex = props.challenge.contributions.findIndex(contribution => contribution.teamId === teamId);
    if (existingIndex < 0) {
      props.challenge.contributions.push(teamContribution);
    } else {
      props.challenge.contributions[existingIndex] = teamContribution;
    }
    textContribution.value = '';
    toast.add({severity: 'success', summary: 'Erfolg', detail: 'Der Text wurde übermittelt.', life: 5000});
  }
  catch (err) {
    textContributionError.value = err.response?.data?.message || 'Der Text konnte nicht übermittelt werden.';
  }
  finally {
    isSubmittingText.value = false;
  }
}

let timeUpdateInterval;

onMounted(() => {
  fetchChallengeContributions();
  timeUpdateInterval = setInterval(() => {
    currentTime.value = Date.now();
  }, 1000);
});

onUnmounted(() => clearInterval(timeUpdateInterval));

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
