<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 07.11.2025
-->

<template>
  <div>
    <!-- The dialog for warnings using a too low screen resolution -->
    <!-- eslint-disable vue/no-v-model-argument -->
    <Dialog
        v-model:visible="dialogVisible"
        modal
    >
      <template #container="{ closeCallback }">
        <div class="flex flex-col items-center p-8 bg-surface-0 dark:bg-surface-900 rounded">
          <div
              class="rounded-full bg-primary text-primary-contrast inline-flex justify-center items-center h-24 w-24 -mt-20"
          >
            <FontAwesomeIcon
                id="confirm-icon"
                :icon="faDisplay"
            />
          </div>
          <span class="font-bold text-2xl block mb-2 mt-6">Houston, we have a problem...</span>
          <p class="mb-0">Die Auflösung deines Bildschirms ist zu klein - die Spielauswertung ist ausgelegt für
            Bildschirme mit
            &#8805; 1024 Pixel, mit dem Handy lässt sich das Spiel sehr schlecht administrieren.</p>
          <div class="flex items-center gap-2 mt-6">
            <Button
                label="Verstanden, ich mach trotzdem weiter"
                class="w-auto"
                @click="closeCallback"
            />
          </div>

        </div>
      </template>
    </Dialog>
    <!-- here starts the app -->
    <div
        v-if="isInitialLoading"
        class="flex flex-col items-center justify-center h-screen bg-surface-50 dark:bg-surface-950"
    >
      <ProgressSpinner />
      <span class="mt-4 font-medium text-lg">Lade Spieldaten...</span>
    </div>
    <div v-else :class="{'challenges-viewport': $route.name === 'challenges'}">
      <menu-bar
          class="reception-menu"
          :elements="receptionStore.menuBarElements"
          show-online-status
          :online="socketStore.connected"
          :help-url="receptionStore.helpUrl"
      />
      <div class="ferropoly-container" :class="{'challenges-content': $route.name === 'challenges'}">
        <div v-if="gameplayStore.isFinalized" :class="{'challenges-content': $route.name === 'challenges'}">
          <router-view />
        </div>
        <div v-else>
          <ferro-jumbotron
              title="Feckin Eejit!"
              info="Keine Ahnung wie du hierhin kamst, aber hier solltest Du nicht sein und es gibt nichts zu sehen."
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>

import MenuBar from '../../../common/components/MenuBar.vue';
import {useReceptionStore} from '../store/ReceptionStore';
import last from 'lodash/last';
import split from 'lodash/split';
import get from 'lodash/get';
import {getReceptionSocket} from '../lib/ReceptionSocket';
import {useTeamsStore} from '../../../lib/store/TeamsStore';
import {usePropertyStore} from '../../../lib/store/PropertyStore';
import {onBeforeUnmount, onMounted, ref} from 'vue';
import Dialog from 'primevue/dialog';
import {faDisplay} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import Button from 'primevue/button';
import {useGameplayStore} from '../../../lib/store/GameplayStore';
import {useTeamAccountStore} from '../../../lib/store/TeamAccountStore';
import {usePicBucketStore} from '../../../lib/store/PicBucketStore';
import {useChancelleryStore} from '../../../lib/store/ChancelleryStore';
import {DateTime} from 'luxon';
import {useRulesStore} from '../../../lib/store/RulesStore';
import ProgressSpinner from 'primevue/progressspinner';
import {useCronJobStore} from '../../../lib/store/CronJobStore';
import {useTravelLogStore} from '../../../lib/store/TravelLogStore';
import {useSocketStore} from '../../../lib/store/SocketStore';
import FerroJumbotron from '../../../lib/components/FerroJumbotron.vue';
import {useChallengesStore} from '../../../common/store/challengesStore';
import {useChallengeContributions} from './challenges/useChallengeContributions';

const receptionStore   = useReceptionStore();
const receptionSocket  = getReceptionSocket();
const chancelleryStore = useChancelleryStore();
const teamsStore       = useTeamsStore();
const propertyStore    = usePropertyStore();
const gameplayStore    = useGameplayStore();
const teamAccountStore = useTeamAccountStore();
const picBucketStore   = usePicBucketStore();
const rulesStore       = useRulesStore();
const cronJobStore     = useCronJobStore();
const travelLogStore   = useTravelLogStore();
const socketStore      = useSocketStore();
const challengesStore   = useChallengesStore();
const {loadContributions} = useChallengeContributions(
  () => gameId,
  picBucketStore,
  {
    clearOnLoad: false,
    onLoaded: contributions => {
      challengesStore.challenges.forEach(challenge => {
        challenge.contributions = contributions.filter(item => item.challengeId === challenge._id);
      });
    },
  }
);

const elements = split(window.location.pathname, '/');
let gameId     = last(elements);

const isInitialLoading = ref(true);
let clockInterval = null;

/** Updates the shared clock used by time-sensitive reception views. */
function updateCurrentTime() {
  gameplayStore.setCurrentTime(DateTime.now());
}

/** Reloads all account transactions after the admin socket connects or reconnects. */
function onSocketConnected() {
  return teamAccountStore.loadTeamAccountEntries(gameId);
}

onMounted(() => {
  updateCurrentTime();
  clockInterval = setInterval(updateCurrentTime, 1000);
  receptionStore.fetchStaticData(gameId)
      .then(async staticData => {
        const start = DateTime.now();
        console.log('Start loading data and socket connection');
        console.log('Init step 1');
        teamsStore.setTeams(staticData.teams);
        gameplayStore.init(staticData.gameplay);
        rulesStore.setRules(staticData.rules);
        console.log('Init step 2');
        await propertyStore.init(gameId, staticData.pricelist);
        console.log('Init step 3');
        await propertyStore.update();
        console.log('Init step 4');
        await teamAccountStore.loadTeamAccountEntries(gameId);
        console.log('Init step 5');
        await picBucketStore.fetchPictures({gameId});
        console.log('Init step 6');
        //Is loaded when switching to chancellery
        //await chancelleryStore.loadChancelleryEntries(gameId);
        console.log('Init step 7');
        await cronJobStore.fetch(gameId);
        console.log('Init step 8');
        await travelLogStore.fetchLog(gameId);
        console.log('Init step 9');
        await challengesStore.fetchData(gameId);
        await loadContributions();
        console.log('Init step 10');
        receptionSocket.initSocket({
          url:       staticData.socketUrl,
          authToken: staticData.authToken.id,
          user:      get(staticData, 'user', 'none'),
          gameId:    gameId
        });
        receptionSocket.socket.on('challenge-contribution', onChallengeContribution);
        receptionSocket.socket.on('connected', onSocketConnected);
        const end = DateTime.now();
        console.log(`Data finally loaded, needed ${end.diff(start).as('seconds')} seconds`)
      })
      .catch(err => {
        console.error(err);
      })
      .finally(() => {
        isInitialLoading.value = false;
      });
})

onBeforeUnmount(() => {
  if (clockInterval) {
    clearInterval(clockInterval);
  }
  if (receptionSocket.socket) {
    receptionSocket.socket.off('connected', onSocketConnected);
  }
});


const dialogVisible = ref(false);

onMounted(() => {
  console.log('window.screen.width', window.screen.width);
  if (window.screen.width < 1024) {
    dialogVisible.value = true;
  }
})

function onChallengeContribution() {
  loadContributions();
}
</script>

<style scoped lang="scss">
.challenges-viewport { display: flex; flex-direction: column; height: 100dvh; }
.challenges-content { display: flex; flex: 1; flex-direction: column; min-height: 0; }
.reception-menu :deep(.p-overlaybadge > .p-badge) {
  scale: 0.75;
}
#confirm-icon {
  font-size: xxx-large;
}
</style>
