<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div class="challenges-page">
    <div class="ferropoly-container">
      <div class="challenges-layout">
        <div class="challenges-list">
          <challenges-list
              v-if="challengesStore.challenges.length"
              show-active-filter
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
import ChallengeHandler from './ChallengeHandler.vue';

const challengesStore = useChallengesStore();

</script>

<style scoped lang="scss">
.challenges-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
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
  width: 18rem;
  flex-shrink: 0;
  min-height: 0;
  border-right: 1px solid #d1d5db;
  padding-right: 1rem;
}

.challenges-editor {
  flex: 1;
  min-width: 0;
  padding-left: 1rem;
}

</style>
