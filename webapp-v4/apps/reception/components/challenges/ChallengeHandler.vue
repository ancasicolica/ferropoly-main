<!---
  Handles a specific challenge in the reception
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div class="handler-scroll">
    <div v-if="!challengesStore.currentChallenge">Wähle eine Challenge aus!</div>
    <div v-else class="challenge-handler">
      <h1>{{ challenge.title }}</h1>
      <template v-if="!selectedContribution">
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
      </template>
      <ContributionEditor v-else :contribution="selectedContribution" :challenge="challenge"
                          :team-name="teamName(selectedContribution.teamId)" :saving="saving" :save-error="saveError"
                          @close="closeContribution" @save="saveReview" />
    </div>
  </div>
</template>

<script setup>

import {useChallengesStore} from '../../../../common/store/challengesStore';
import {useTeamsStore} from '../../../../lib/store/TeamsStore';
import {computed, ref, watch} from 'vue';
import axios from 'axios';
import {getAuthToken} from '../../../../common/adapters/authToken';
import ChallengeOverview from './ChallengeOverview.vue';
import ContributionCard from './ContributionCard.vue';
import ContributionEditor from './ContributionEditor.vue';

const challengesStore = useChallengesStore();
const teamsStore = useTeamsStore();
const selectedId = ref(null);
const saving = ref(false);
const saveError = ref('');
const challenge = computed(() => challengesStore.currentChallenge);
const selectedContribution = computed(() => challenge.value?.contributions?.find(item => item._id === selectedId.value));
const closeContribution = () => { selectedId.value = null; saveError.value = ''; };
watch(challenge, closeContribution);

async function saveReview(review) {
  if (saving.value || !selectedContribution.value) return;
  const contribution = selectedContribution.value;
  saving.value = true;
  saveError.value = '';
  try {
    const authToken = await getAuthToken();
    const gameId = encodeURIComponent(challengesStore.gameId);
    const challengeId = encodeURIComponent(contribution.challengeId);
    const teamId = encodeURIComponent(contribution.teamId);
    const response = await axios.post(`/challengeContribute/${gameId}/${challengeId}/${teamId}/review`, {authToken, ...review});
    Object.assign(contribution, response.data);
    closeContribution();
  } catch (error) {
    console.error(error);
    saveError.value = 'Die Bewertung konnte nicht gespeichert werden. Bitte erneut versuchen.';
  } finally {
    saving.value = false;
  }
}

const teamName = id => teamsStore.idToTeamName(id) || `Team ${id}`;

</script>

<style scoped lang="scss">
.handler-scroll { height: 100%; min-height: 0; overflow-y: auto; }
.challenge-handler { padding-bottom: 2rem; }
h2 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.contribution-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; }

</style>
