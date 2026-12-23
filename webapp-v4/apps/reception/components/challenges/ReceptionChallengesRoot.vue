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
import {usePicBucketStore} from '../../../../lib/store/PicBucketStore';
import {onMounted} from 'vue';
import ChallengeHandler from './ChallengeHandler.vue';
import CallActiveWarningBanner from '../CallActiveWarningBanner.vue';
import {useChallengeContributions} from './useChallengeContributions';
import Button from 'primevue/button';
import {faRotate} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';

const challengesStore                         = useChallengesStore();
const picBucketStore                          = usePicBucketStore();
const {loading, loadError, loadContributions} = useChallengeContributions(
    () => challengesStore.gameId,
    picBucketStore,
    {
      clearOnLoad:      false,
      skipWhileLoading: true,
      onLoaded:         contributions => {
        challengesStore.challenges.forEach(challenge => {
          challenge.contributions = contributions.filter(item => item.challengeId === challenge._id);
        });
      },
    }
);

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
