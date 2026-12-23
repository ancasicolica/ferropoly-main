<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 24.11.2026
-->

<template>
  <div>
    <h1>Challenges</h1>
    <section aria-labelledby="active-challenges-title">
      <h2 id="active-challenges-title">Aktive Challenges</h2>
      <div v-if="activeChallenges.length === 0">Aktuell gibt es keine Challenges, komm später wieder vorbei!</div>
      <check-in-challenge v-for="challenge in activeChallenges" :challenge="challenge" :key="challenge._id" />
    </section>
    <section aria-labelledby="completed-challenges-title">
      <div class="completed-challenges-header">
        <h2 id="completed-challenges-title">Abgeschlossene Challenges</h2>
        <div class="mt-2 mb-2">
          <Button
              variant="outlined"
              type="button"
              severity="info"
              fluid aria-controls="completed-challenges-list"
              :aria-expanded="showCompletedChallenges"
              @click="showCompletedChallenges = !showCompletedChallenges"
          >
            {{ showCompletedChallenges ? 'ausblenden' : 'einblenden' }}
          </Button>
        </div>
      </div>
      <div v-if="showCompletedChallenges" id="completed-challenges-list">
        <div v-if="completedChallenges.length === 0">Keine abgeschlossenen Challenges mit einem Beitrag deiner Gruppe.
        </div>
        <check-in-challenge v-for="challenge in completedChallenges" :challenge="challenge" :key="challenge._id" />
      </div>
    </section>
  </div>
</template>

<script setup>

import axios from 'axios';
import Button from 'primevue/button';
import {computed, onMounted, ref} from 'vue';
import {useCheckInStore} from '../../store/CheckInStore';
import {useChallengesStore} from '../../../../common/store/challengesStore';
import {loadContributions} from '../../../../lib/adapters/challengeContributions';
import CheckInChallenge from './CheckInChallenge.vue';

const challengesStore         = useChallengesStore();
const checkInStore            = useCheckInStore();
const activeChallenges        = computed(() => challengesStore.challenges);
const completedChallenges     = ref([]);
const showCompletedChallenges = ref(false);

/** Loads ended challenges and keeps only those with contributions from the current team. */
async function loadCompletedChallenges() {
  const gameId = challengesStore.gameId;
  const teamId = checkInStore.team?.uuid;
  if (!gameId || !teamId) {
    return;
  }

  try {
    const response                    = await axios.get(`/challenges/all/${encodeURIComponent(gameId)}`);
    const now                         = Date.now();
    const endedChallenges             = response.data.filter(challenge => {
      const end = new Date(challenge.schedule?.end).getTime();
      return Number.isFinite(end) && end < now;
    });
    const teamContributions            = endedChallenges.length > 0 ? await loadContributions(gameId, {teamId}) : [];
    const challengesWithContributions = endedChallenges.map(challenge => ({
      ...challenge,
      contributions: teamContributions.filter(contribution => contribution.challengeId === challenge._id),
      teamContributionsLoaded: true
    }));
    completedChallenges.value         = challengesWithContributions.filter(challenge =>
        challenge.contributions.some(contribution => contribution.contributions?.length > 0));
  }
  catch (error) {
    console.error('Abgeschlossene Challenges konnten nicht geladen werden', error);
  }
}

onMounted(async () => {
  await challengesStore.fetchCurrentChallenges();
  await loadCompletedChallenges();
})
</script>

<style scoped lang="scss">

</style>
