<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 24.12.2026
-->

<template>
  <div  class="mt-2" >
    <FerroCard
        title="Challenges"
        condensed
    >

      <span v-if="challengeActive">
        Aktuell ist eine Challenge aktiv.
      </span>
      <span v-else>
        Aktuell ist keine Challenge aktiv.
      </span>
      <span v-if="challengesStore.reviewsRequired > 0">
        <span v-if="challengesStore.reviewsRequired === 1">Eine Bewertung für eine Challenge steht noch aus.</span>
        <span v-if="challengesStore.reviewsRequired > 1">Es stehen noch {{ challengesStore.reviewsRequired }} Bewertungen für mindestens eine Challenge aus.</span>
      </span>
      <div class="mt-2">
        <Button
            size="small"
            as="a"
            href="#/challenges"
            severity="secondary"
        >
          Zu den Challenges
        </Button>

      </div>

    </FerroCard>
  </div>
</template>

<script setup>

import FerroCard from '../../../../common/components/FerroCard.vue';
import {useChallengesStore} from '../../../../common/store/challengesStore';
import Button from 'primevue/button';
import {computed} from 'vue';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';

const challengesStore = useChallengesStore();
const gameplayStore = useGameplayStore();
/** Keeps the status in sync with the reception's ticking clock. */
const challengeActive = computed(() => challengesStore.isChallengeActiveAt(gameplayStore.currentTime.toMillis()));
</script>

<style scoped lang="scss">

</style>
