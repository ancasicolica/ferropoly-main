<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div class="challenges-page">
    <call-active-warning-banner />
    <div class="ferropoly-container">
      <div class="challenges-layout">
        <div class="challenges-list">
          <button type="button" class="refresh-button" :disabled="loading" @click="loadContributions">
            {{ loading ? 'Lade Beiträge…' : 'Beiträge aktualisieren' }}
          </button>
          <p v-if="loadError" role="alert">{{ loadError }}</p>
          <challenges-list
              v-if="challengesStore.challenges.length"
              show-active-filter
              evaluation-mode
          />
          <p v-else>Lege eine erste Challenge an, damit diese hier angezeigt wird</p>
        </div>
        <div class="challenges-editor">
          <challenge-handler />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>

import ChallengesList from '../../../../common/components/challenges/challengesList.vue';
import {useChallengesStore} from '../../../../common/store/challengesStore';
import {ChallengeContribution} from '../../../../common/lib/ChallengeContribution';
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import {onMounted, ref} from 'vue';
import axios from 'axios';
import ChallengeHandler from './ChallengeHandler.vue';
import CallActiveWarningBanner from '../CallActiveWarningBanner.vue';

const challengesStore = useChallengesStore();
const picBucketStore = usePicBucketStore();
const loading = ref(false);
const loadError = ref('');

async function loadContributions() {
  if (loading.value || !challengesStore.gameId) return;
  loading.value = true;
  loadError.value = '';
  try {
    const response = await axios.get(`/challengeContribute/${encodeURIComponent(challengesStore.gameId)}`);
    const contributions = response.data.map(item => new ChallengeContribution(item));
    challengesStore.challenges.forEach(challenge => {
      challenge.contributions = contributions.filter(item => item.challengeId === challenge._id);
    });
    await picBucketStore.fetchPictures({gameId: challengesStore.gameId});
  } catch (err) {
    console.error(err);
    loadError.value = 'Die Beiträge konnten nicht geladen werden.';
  } finally {
    loading.value = false;
  }
}

onMounted(loadContributions);

</script>

<style scoped lang="scss">
.challenges-page {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.ferropoly-container {
  flex: 1;
  min-height: 0;
}

.challenges-layout {
  display: flex;
  height: 100%;
}

.challenges-list {
  display: flex;
  flex-direction: column;
  width: 18rem;
  flex-shrink: 0;
  min-height: 0;
  border-right: 1px solid #d1d5db;
  padding-right: 1rem;
}

.challenges-list-content {
  flex: 1;
  height: auto;
}

.refresh-button {
  flex-shrink: 0;
  margin-bottom: 0.75rem;
  cursor: pointer;
}

.challenges-editor {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding-left: 1rem;
}

</style>
