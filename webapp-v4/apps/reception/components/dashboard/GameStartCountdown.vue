<!---
  A countdown to the game start for the reception dashboard
  Ferropoly Main
  Created: 27.12.2026
  Copyright © Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
-->

<template>
  <FerroCard
      title="Spielstart"
      condensed
  >
    <div class="text-center">
      <p v-if="showDays">{{ daysText }}</p>
      <template v-else>
        <p>Das Spiel startet in</p>
        <p class="text-4xl font-semibold tabular-nums">
          {{ hours }}:{{ minutes }}:{{ seconds }}
        </p>
      </template>
    </div>
  </FerroCard>
</template>

<script setup>

import FerroCard from '../../../../common/components/FerroCard.vue';

defineProps({
  showDays: {
    type:     Boolean,
    required: true,
  },
  daysText: {
    type:     String,
    required: true,
  },
  hours: {
    type:     String,
    required: true,
  },
  minutes: {
    type:     String,
    required: true,
  },
  seconds: {
    type:     String,
    required: true,
  },
});

</script>

<style scoped lang="scss">

</style>
