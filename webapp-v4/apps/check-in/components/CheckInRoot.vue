<!---

  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 27.12.2025
-->

<template>
  <div>
    <Toast />
    <div
        v-if="isInitialLoading"
        class="flex flex-col items-center justify-center h-screen bg-surface-50 dark:bg-surface-950"
    >
      <ProgressSpinner />
      <span class="mt-4 font-medium text-lg">Lade Spieldaten...</span>
    </div>
    <div v-else>
      <menu-bar
          :elements="checkInStore.menuBarElements"
          show-online-status
          :online="socketStore.connected"
          help-url="https://www.ferropoly.ch/hilfe/ferropoly-spiel/3-0/checkin/"
      />
      <div class="ferropoly-container">
        <CheckInGameStartCountdown
            :game-start-ts="gameplayStore.gameplay?.scheduling?.gameStartTs"
        />
        <CheckInUpload ref="checkInUpload" v-show="$route.name === 'upload'" />
        <router-view v-if="$route.name !== 'upload'" />
      </div>
    </div>
  </div>
</template>

<script setup>

import MenuBar from '../../../common/components/MenuBar.vue';
import ProgressSpinner from 'primevue/progressspinner';
import CheckInUpload from './upload/CheckInUpload.vue';
import CheckInGameStartCountdown from './CheckInGameStartCountdown.vue';
import {onMounted, provide, ref} from 'vue';
import {useCheckInStore} from '../store/CheckInStore';
import get from 'lodash/get';
import last from 'lodash/last';
import split from 'lodash/split';
import {DateTime} from 'luxon';
import {getReceptionSocket} from '../../reception/lib/ReceptionSocket';
import {useTeamsStore} from '../../../lib/store/TeamsStore';
import {usePropertyStore} from '../../../lib/store/PropertyStore';
import {useGameplayStore} from '../../../lib/store/GameplayStore';
import {useTeamAccountStore} from '../../../lib/store/TeamAccountStore';
import {usePicBucketStore} from '../../../lib/store/PicBucketStore';
import {useRulesStore} from '../../../lib/store/RulesStore';
import {useCronJobStore} from '../../../lib/store/CronJobStore';
import {useTravelLogStore} from '../../../lib/store/TravelLogStore';
import {useSocketStore} from '../../../lib/store/SocketStore';
import {useGeoLocationStore} from '../store/GeoLocationStore';
import geograph from '../lib/geograph';
import Toast from 'primevue/toast';
import {useToast} from 'primevue/usetoast';
import {useChallengesStore} from '../../../common/store/challengesStore';
import {CHALLENGE_START, CHALLENGE_HALF_TIME, CHALLENGE_END} from '../../../../common/lib/schedulerEventTypes';
import {Challenge} from '../../../common/lib/Challenge';
import {formatPrice} from '../../../common/lib/formatters';

const toast         = useToast();
const checkInUpload = ref(null);
provide('checkInUpload', checkInUpload);
const isInitialLoading = ref(true);
const elements         = split(window.location.pathname, '/');
let gameId             = last(elements);

const checkInStore     = useCheckInStore();
const receptionSocket  = getReceptionSocket();
const teamsStore       = useTeamsStore();
const propertyStore    = usePropertyStore();
const gameplayStore    = useGameplayStore();
const teamAccountStore = useTeamAccountStore();
const picBucketStore   = usePicBucketStore();
const rulesStore       = useRulesStore();
const cronJobStore     = useCronJobStore();
const travelLogStore   = useTravelLogStore();
const socketStore      = useSocketStore();
const geoLocationStore = useGeoLocationStore();
const challengesStore  = useChallengesStore();

function onPlayerPositionUpdateHandler(staticData) {
  return function (position) {
    receptionSocket.emit('player-position', {
      cmd:    'positionUpdate',
      gameId: staticData.currentGameId,
      teamId: staticData?.team?.uuid,
      user:   staticData.user,
      position
    })
  }
}

onMounted(() => {
  checkInStore.fetchStaticData(gameId)
      .then(async staticData => {
        const start = DateTime.now();
        console.log('Start loading data and socket connection');
        console.log('Init step 1');
        teamsStore.setTeams(staticData.teams);
        gameplayStore.init(staticData.gameplay);
        rulesStore.setRules(staticData.rules);
        console.log('Init step 2');
        await propertyStore.init(gameId, staticData.pricelist, {teamId: staticData?.team?.uuid});
        console.log('Init step 3');
        await propertyStore.update({teamId: staticData?.team?.uuid});
        console.log('Init step 4');
        await teamAccountStore.loadTeamAccountEntries(gameId, staticData?.team?.uuid);
        console.log('Init step 5');
        await picBucketStore.fetchPictures({gameId, teamId: staticData?.team?.uuid});
        console.log('Init step 6');
        geoLocationStore.init();
        console.log('Init step 7');
        await cronJobStore.fetch(gameId);
        console.log('Init step 8');
        await travelLogStore.fetchLog(gameId, staticData?.team?.uuid);
        geograph.on('player-position-update', onPlayerPositionUpdateHandler(staticData));
        console.log('Init step 9');
        checkInStore.team = staticData.team;
        await challengesStore.fetchCurrentChallenges(gameId);
        if (staticData?.team?.uuid) {
          try {
            await challengesStore.loadContributions({teamId: staticData.team.uuid});
          }
          catch (err) {
            console.error('Challenge contributions could not be loaded', err);
          }
        }
        console.log('Init step 10');
        receptionSocket.initSocket({
          url:       staticData.socketUrl,
          authToken: staticData.authToken.id,
          user:      get(staticData, 'user', 'none'),
          gameId:    gameId,
          teamId:    staticData?.team?.uuid
        });
        receptionSocket.socket.on('building-allowed', onBuildingAllowed);
        receptionSocket.socket.on('challenges', onChallenges);
        receptionSocket.socket.on('challenge-review', onChallengeReview);
        const end = DateTime.now();
        console.log(`Data finally loaded, needed ${end.diff(start).as('seconds')} seconds`)
      })
      .catch(err => {
        console.error(err);
      })
      .finally(() => {
        isInitialLoading.value = false;
      })
})

function onBuildingAllowed() {
  toast.add({
    severity: 'info',
    summary:  'Spielrunde abgeschlossen',
    detail:   'Die Mieten wurden ausbezahlt, es kann wieder gebaut werden!',
    life:     5000
  })
}

/** Handles challenge lifecycle notifications received from the game socket. */
function onChallenges(info) {
  if (info.type === CHALLENGE_START) {
    toast.add({
      severity: 'info',
      summary:  'Challenge gestartet',
      detail:   `Die Challenge "${info.challenge?.title}" hat soeben gestartet.`,
      life:     5000
    });
    challengesStore.addChallenge(new Challenge(info.challenge));
  } else if (info.type === CHALLENGE_HALF_TIME) {
    if (!hasTeamContribution(info.challenge?._id)) {
      toast.add({
        severity: 'info',
        summary:  'Challenge Halbzeit',
        detail:   `Bei der Challenge "${info.challenge?.title}", verpasse deinen Beitrag nicht!`,
        life:     5000
      });
    }
  } else if (info.type === CHALLENGE_END) {
    if (!hasTeamContribution(info.challenge?._id)) {
      toast.add({
        severity: 'info',
        summary:  'Challenge beendet',
        detail:   `Die Challenge "${info.challenge?.title}" ist beendet.`,
        life:     5000
      });
    }
    challengesStore.cleanChallenges();
  }
}

/** Checks whether the current team's contribution is stored for a challenge. */
function hasTeamContribution(challengeId) {
  const teamId = checkInStore.team?.uuid;
  const challenge = challengesStore.challenges.find(item => item._id === challengeId);
  return Boolean(teamId && challenge?.contributions?.some(contribution =>
    contribution.teamId === teamId && contribution.contributions?.length > 0));
}

async function onChallengeReview(info) {
  try {
    const contribution = info.contribution;
    if (!contribution) {
      console.error('Failed to get contribution', contribution, info);
      return;
    }
    if (contribution.review) {
      if (contribution.review.accomplished) {
        toast.add({
          severity: 'success',
          summary:  'Challenge erfüllt!',
          detail:   `Die Challenge "${info.challenge?.title}" wurde erfüllt und mit ${formatPrice(contribution.review.reward)} belohnt.`,
          life:     8000
        });
      } else {
        toast.add({
          severity: 'warn',
          summary:  'Challenge nicht erfüllt',
          detail:   `Die Challenge "${info.challenge?.title}" wurde von der Spielleitung als "nicht erfüllt" markiert: ${contribution.review.comment}`,
          life:     12000
        });
      }
      await challengesStore.fetchCurrentChallenges(gameId);
      await challengesStore.loadContributions({teamId: checkInStore.team?.uuid});
    }
  }
  catch (ex) {
    console.error('Error in onChallengeReview', ex);
  }
}

</script>

<style scoped lang="scss">

</style>
