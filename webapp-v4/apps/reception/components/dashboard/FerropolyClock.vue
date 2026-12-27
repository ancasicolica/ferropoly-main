<!---
  A clock for Ferropoly
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 31.12.2025
-->

<template>
  <div>
    <FerroCard
        title="Spieluhr"
        condensed
    >
      <h1 style="text-align: center;">{{ currentTime }}</h1>
      <div v-if="gameplayStore.gameActive"> Nächster Termin: {{ nextType }}
        <span v-if="nextTimeRelative"> {{ nextTimeRelative }}: {{ nextTime }}</span>
      </div>
    </FerroCard>
  </div>
</template>

<script setup>
import {DateTime} from 'luxon';
import {computed} from 'vue';
import FerroCard from '../../../../common/components/FerroCard.vue';
import {useCronJobStore} from '../../../../lib/store/CronJobStore';
import {cronjobTypeToText} from '../../../../lib/cronJob';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';

const cronJobStore     = useCronJobStore();
const gameplayStore    = useGameplayStore();
const currentTime      = computed(() => gameplayStore.currentTime.toLocaleString(DateTime.TIME_WITH_SECONDS));
/** Tracks the next job as the shared gameplay clock advances. */
const nextCronJob      = computed(() => cronJobStore.getNextCronJob(gameplayStore.currentTime));

/** Returns the display name for the next scheduled job. */
const nextType           = computed(() => {
  const next = nextCronJob.value;
  if (next) {
    return cronjobTypeToText(next.type);
  }
  return '';
})
/** Returns the relative time remaining until the next scheduled job. */
const nextTimeRelative  = computed(() => nextCronJob.value?.timestamp.toRelative({
  style: 'long',
  unit:  ['minutes', 'seconds'],
  base:  gameplayStore.currentTime
}) || '');

/** Returns the local clock time for the next scheduled job. */
const nextTime = computed(() => {
  const next = nextCronJob.value;
  if (next) {
    return next.timestamp.toLocaleString(DateTime.TIME_SIMPLE);
  }
  return '';
})
</script>

<style scoped lang="scss">

</style>
