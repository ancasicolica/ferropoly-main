<!---
  A countdown to the game start for check-in
  Ferropoly Main
  Created: 27.12.2026
  Copyright © Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
-->

<template>
  <div v-if="showStartCountdown" class="shadow-md p-4 rounded-lg bg-green-100 max-w-md">
    <p v-if="showDays" class="text-center">{{ daysText }}</p>
    <template v-else>
      <p class="text-center">Das Spiel startet in</p>
      <p class="text-4xl font-semibold tabular-nums text-center">
        {{ hours }}:{{ minutes }}:{{ seconds }}
      </p>
    </template>
  </div>
</template>

<script setup>

import {useGameStartCountdown} from '../../../lib/composables/useGameStartCountdown';

const props = defineProps({
  gameStartTs: {
    type:    Object,
    default: undefined,
  },
});

const {showStartCountdown, showDays, daysText, hours, minutes, seconds} = useGameStartCountdown(
    () => props.gameStartTs);

</script>

<style scoped lang="scss">

</style>
