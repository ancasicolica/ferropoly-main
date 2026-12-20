<!---
  Handles a specific challenge in the reception
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 20.12.2026
-->

<template>
  <div>
    <div v-if="!challengesStore.currentChallenge">Wähle eine Challenge aus!</div>
    <div v-else>
      <h1> {{challengesStore.currentChallenge.title}}</h1>
    </div>
  </div>
</template>

<script setup>

import {useChallengesStore} from '../../../../common/store/challengesStore';

const challengesStore = useChallengesStore();

</script>

<style scoped lang="scss">

</style>
