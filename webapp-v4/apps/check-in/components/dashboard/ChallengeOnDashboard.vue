<!---
  Challenge oin
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 24.11.2026
-->

<template>
  <div>
    <div class="shadow-md p-4 rounded-lg bg-white max-w-md">
      <h3>Challenges</h3>
      <a href="#challenges">Challenges ansehen</a>
      <div class="mt-2 grid grid-cols-2 gap-y-1">
        <span>Erfüllt</span><span class="text-right">{{ challengeCounts.fulfilled }}</span>
        <span>Nicht erfüllt</span><span class="text-right">{{ challengeCounts.notFulfilled }}</span>
        <span>In Bearbeitung</span><span class="text-right">{{ challengeCounts.inProgress }}</span>
      </div>
    </div>

  </div>
</template>

<script setup>

import axios from 'axios';
import {computed, onMounted, ref} from 'vue';
import {useCheckInStore} from '../../store/CheckInStore';
import {useChallengesStore} from '../../../../common/store/challengesStore';

const challengesStore = useChallengesStore();
const checkInStore = useCheckInStore();
const challenges = ref([]);
const teamContributions = ref([]);

const challengeCounts = computed(() => {
  const now = Date.now();
  return challenges.value.reduce((counts, challenge) => {
    const contribution = teamContributions.value.find(item => item.challengeId === challenge._id);
    if (contribution?.review?.accomplished === true) {
      counts.fulfilled++;
      return counts;
    }
    if (contribution?.review?.accomplished === false) {
      counts.notFulfilled++;
      return counts;
    }

    const start = challenge.schedule?.start == null ? NaN : new Date(challenge.schedule.start).getTime();
    const end = challenge.schedule?.end == null ? NaN : new Date(challenge.schedule.end).getTime();
    const isActive = Number.isFinite(start) && Number.isFinite(end) && start <= now && now <= end;
    const isPendingReview = contribution?.review == null && contribution?.contributions?.length > 0;
    if (isActive || isPendingReview) {
      counts.inProgress++;
    }
    return counts;
  }, {fulfilled: 0, notFulfilled: 0, inProgress: 0});
});

/** Loads all challenges and the contributions belonging to this team for the dashboard summary. */
async function loadChallengeDashboardData() {
  const gameId = challengesStore.gameId;
  const teamId = checkInStore.team?.uuid;
  if (!gameId || !teamId) {
    return;
  }

  try {
    const [challengeResponse, contributions] = await Promise.all([
      axios.get(`/challenges/all/${encodeURIComponent(gameId)}`),
      challengesStore.loadContributions({teamId})
    ]);
    challenges.value = challengeResponse.data;
    teamContributions.value = contributions;
  }
  catch (error) {
    console.error('Challenge-Übersicht konnte nicht geladen werden', error);
  }
}

onMounted(loadChallengeDashboardData);
</script>

<style scoped lang="scss">

</style>
