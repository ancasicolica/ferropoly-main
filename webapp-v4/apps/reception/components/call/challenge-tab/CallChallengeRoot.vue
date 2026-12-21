<!---
  Root Element, when a challenge is handled during a call
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div class="call-challenges">
    <template v-if="!selected">
      <Button label="Beiträge aktualisieren" severity="secondary" :disabled="loading" @click="loadContributions" />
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
import axios from 'axios';
import Button from 'primevue/button';
import {useReceptionStore} from '../../../store/ReceptionStore';
import {useChallengesStore} from '../../../../../common/store/challengesStore';
import {ChallengeContribution} from '../../../../../common/lib/ChallengeContribution';
import {usePicBucketStore} from '../../../../../lib/store/PicBucketStore';
import {useContributionReview} from '../../challenges/useContributionReview';
import ContributionCard from '../../challenges/ContributionCard.vue';
import ContributionEditor from '../../challenges/ContributionEditor.vue';

const receptionStore = useReceptionStore();
const challengesStore = useChallengesStore();
const picBucketStore = usePicBucketStore();
const contributions = ref([]);
const selectedId = ref(null);
const loading = ref(false);
const loadError = ref('');
const teamId = computed(() => receptionStore.activeCall?.team?.uuid);
const teamName = computed(() => receptionStore.activeCall?.team?.name || '');
const teamContributions = computed(() => contributions.value
  .filter(item => item.teamId === teamId.value)
  .map(contribution => ({contribution, challenge: challengesStore.challenges.find(item => item._id === contribution.challengeId)}))
  .filter(item => item.challenge));
const selected = computed(() => teamContributions.value.find(item => item.contribution._id === selectedId.value));
const selectedContribution = computed(() => selected.value?.contribution);
const closeContribution = () => { selectedId.value = null; saveError.value = ''; };
const {saving, saveError, saveReview} = useContributionReview(challengesStore, selectedContribution, closeContribution);
let loadSequence = 0;

async function loadContributions() {
  const sequence = ++loadSequence;
  contributions.value = [];
  closeContribution();
  loadError.value = '';
  if (!teamId.value || !challengesStore.gameId) { loading.value = false; return; }
  loading.value = true;
  try {
    const response = await axios.get(`/challengeContribute/${encodeURIComponent(challengesStore.gameId)}`);
    await picBucketStore.fetchPictures({gameId: challengesStore.gameId});
    if (sequence === loadSequence) contributions.value = response.data.map(item => new ChallengeContribution(item));
  } catch (error) {
    console.error(error);
    if (sequence === loadSequence) loadError.value = 'Die Beiträge konnten nicht geladen werden.';
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}

watch(teamId, loadContributions, {immediate: true});
</script>

<style scoped lang="scss">
.call-challenges { max-height: 70vh; overflow-y: auto; }
.contribution-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.75rem; margin-top: 1rem; }
</style>
