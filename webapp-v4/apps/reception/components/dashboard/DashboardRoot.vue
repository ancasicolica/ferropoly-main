<!---
  The dashboard of the reception
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 08.11.2025
-->

<template>
  <div>
    <call-active-warning-banner />
    <h1>Übersicht</h1>
    <div class="flex gap-2">
      <div class="basis-1/3">
        <GameStartCountdown
            v-if="showStartCountdown"
            :show-days="showDays"
            :days-text="daysText"
            :hours="hours"
            :minutes="minutes"
            :seconds="seconds"
        />
        <FerroCard
            v-else
            title="Rangliste"
            condensed
        >
          <template #controls>
            <a :href="downloadUrl">
              <FontAwesomeIcon :icon="faDownload" />
            </a>
          </template>

          <RankingList />
        </FerroCard>
      </div>
      <div class="basis-1/3">
        <ferropoly-clock />
        <dashboard-challenges/>
      </div>
      <div class="basis-1/3">
        <game-log-card />
      </div>
    </div>
  </div>
</template>

<script setup>

import CallActiveWarningBanner from '../CallActiveWarningBanner.vue';
import FerroCard from '../../../../common/components/FerroCard.vue';
import RankingList from '../../../../lib/components/RankingList.vue';
import GameStartCountdown from './GameStartCountdown.vue';
import {faDownload} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import {computed, onMounted} from 'vue';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';
import {useGameStartCountdown} from '../../../../lib/composables/useGameStartCountdown';
import {useReceptionStore} from '../../store/ReceptionStore';
import FerropolyClock from './FerropolyClock.vue';
import GameLogCard from './GameLogCard.vue';
import DashboardChallenges from './DashboardChallenges.vue';

const receptionStore = useReceptionStore();
const gameplayStore  = useGameplayStore();
const {showStartCountdown, showDays, daysText, hours, minutes, seconds} = useGameStartCountdown(
    () => gameplayStore.gameplay?.scheduling?.gameStartTs);
const downloadUrl    = computed(() => {
  return `/download/rankinglist/${receptionStore.gameId}`;
})

onMounted(() => {
  receptionStore.setHelpUrl('https://www.ferropoly.ch/hilfe/ferropoly-spiel/3-0/reception/overview/')
});

</script>

<style scoped lang="scss">

</style>
