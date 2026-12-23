<!---
  Root Element, when a challenge is handled during a call
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div class="call-challenges">
    <template v-if="!selected">
      <Button
          variant="text"
          raised
          severity="secondary"
          class="refresh-button"
          :disabled="loading"
          @click="loadContributions"
      >
        {{ loading ? 'Lade Beiträge…' : 'Beiträge aktualisieren' }}
        <FontAwesomeIcon :icon="faRotate" />
      </Button>
      <p v-if="loadError" role="alert">{{ loadError }}</p>
      <p v-else-if="loading">Beiträge werden geladen…</p>
      <p v-else-if="!teamContributions.length">Keine Beiträge vorhanden.</p>
      <div v-else class="contribution-grid">
        <ContributionCard v-for="item in teamContributions" :key="item.contribution._id"
                          :contribution="item.contribution" :team-name="item.challenge.title"
                          @click="selectedId = item.contribution._id" />
      </div>
    </template>
    <template v-else>
      <h2>{{ selected.challenge.title }}</h2>
      <ContributionEditor :key="selected.contribution._id" :challenge="selected.challenge"
                          :contribution="selected.contribution" :team-name="teamName"
                          :saving="saving" :save-error="saveError" @close="closeContribution" @save="saveReview" />
    </template>
  </div>
</template>

<script setup>
import {computed, ref, watch} from 'vue';
import Button from 'primevue/button';
import {useReceptionStore} from '../../../store/ReceptionStore';
import {useChallengesStore} from '../../../../../common/store/challengesStore';
import {usePicBucketStore} from '../../../../../lib/store/PicBucketStore';
import {useContributionReview} from '../../challenges/useContributionReview';
import {useChallengeContributions} from '../../challenges/useChallengeContributions';
import ContributionCard from '../../challenges/ContributionCard.vue';
import ContributionEditor from '../../challenges/ContributionEditor.vue';
import {faRotate} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';

const receptionStore = useReceptionStore();
const challengesStore = useChallengesStore();
const picBucketStore = usePicBucketStore();
const selectedId = ref(null);
const teamId = computed(() => receptionStore.activeCall?.team?.uuid);
const teamName = computed(() => receptionStore.activeCall?.team?.name || '');
const closeContribution = () => { selectedId.value = null; saveError.value = ''; };
const {contributions, loading, loadError, loadContributions} = useChallengeContributions(
  () => challengesStore.gameId,
  picBucketStore,
  {
    canLoad: () => !!teamId.value,
    onLoadStart: closeContribution,
  }
);
const teamContributions = computed(() => contributions.value
  .filter(item => item.teamId === teamId.value)
  .map(contribution => ({contribution, challenge: challengesStore.challenges.find(item => item._id === contribution.challengeId)}))
  .filter(item => item.challenge));
const selected = computed(() => teamContributions.value.find(item => item.contribution._id === selectedId.value));
const selectedContribution = computed(() => selected.value?.contribution);
const {saving, saveError, saveReview} = useContributionReview(challengesStore, selectedContribution, closeContribution);

watch(teamId, loadContributions, {immediate: true});
</script>

<style scoped lang="scss">
.call-challenges { max-height: 70vh; overflow-y: auto; }
.contribution-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; margin-top: 1rem; }
</style>
