/**
 * Provides the time remaining until a game's scheduled start
 * Ferropoly Main
 * Created: 27.12.2026
 * Copyright © Ferropoly
 */

import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {DateTime} from 'luxon';

/** Tracks and formats the countdown for a dynamically loaded game start time. */
export function useGameStartCountdown(getGameStartTs) {
  const currentTime = ref(DateTime.now().toMillis());
  const gameStartTimestamp = computed(() => {
    const gameStartTs = getGameStartTs();
    if (!DateTime.isDateTime(gameStartTs) || !gameStartTs.isValid) {
      return null;
    }

    const timestamp = gameStartTs.toMillis();
    return Number.isFinite(timestamp) ? timestamp : null;
  });
  const showStartCountdown = computed(() => {
    return gameStartTimestamp.value !== null && currentTime.value < gameStartTimestamp.value;
  });
  const remainingMilliseconds = computed(() => {
    if (!showStartCountdown.value) {
      return 0;
    }
    return gameStartTimestamp.value - currentTime.value;
  });
  const showDays = computed(() => {
    return remainingMilliseconds.value > 24 * 60 * 60 * 1000;
  });
  const daysText = computed(() => {
    const days = Math.floor(remainingMilliseconds.value / (24 * 60 * 60 * 1000));
    return `in ${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
  });
  const remainingSeconds = computed(() => {
    if (!showStartCountdown.value) {
      return 0;
    }
    return Math.max(0, Math.ceil((gameStartTimestamp.value - currentTime.value) / 1000));
  });
  const hours = computed(() => {
    return Math.floor(remainingSeconds.value / 3600).toString().padStart(2, '0');
  });
  const minutes = computed(() => {
    return Math.floor((remainingSeconds.value % 3600) / 60).toString().padStart(2, '0');
  });
  const seconds = computed(() => {
    return (remainingSeconds.value % 60).toString().padStart(2, '0');
  });
  let timerId = null;

  /** Stops the countdown timer when it is no longer needed. */
  const stopClock = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  /** Refreshes the current time and stops ticking once the game has started. */
  const updateCurrentTime = () => {
    currentTime.value = DateTime.now().toMillis();
    if (!showStartCountdown.value) {
      stopClock();
    }
  }

  /** Starts or stops the countdown timer based on the currently loaded start time. */
  const syncClock = () => {
    updateCurrentTime();
    if (showStartCountdown.value && timerId === null) {
      timerId = setInterval(updateCurrentTime, 1000);
    } else if (!showStartCountdown.value) {
      stopClock();
    }
  }

  watch(gameStartTimestamp, syncClock);
  onMounted(syncClock);
  onBeforeUnmount(stopClock);

  return {
    showStartCountdown,
    showDays,
    daysText,
    remainingSeconds,
    hours,
    minutes,
    seconds
  };
}