/**
 * Tests the reception dashboard game-start countdown
 * Ferropoly Main
 * Created: 27.12.2026
 * Copyright © Ferropoly
 */

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript, compileTemplate} = require('@vue/compiler-sfc');
const {computed, reactive, ref} = require('vue');
const {DateTime: LuxonDateTime} = require('luxon');
const path = require('node:path');

/** Compiles a Vue component and exposes its setup bindings for assertions. */
function createComponent(filename, dependencies, props = {}) {
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: path.basename(filename)});
  const template = compileTemplate({source: descriptor.template.content, filename, id: path.basename(filename),
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return component.setup(props, {expose() {}, emit() {}});
}

/** Creates game-start countdown state with a controllable clock and lifecycle hooks. */
function createCountdown(getGameStartTs, initialTime) {
  const filename = path.join(__dirname, '../../../webapp-v4/lib/composables/useGameStartCountdown.js');
  const mountedCallbacks = [];
  const unmountedCallbacks = [];
  const watchers = [];
  let nowTimestamp = initialTime;
  let intervalCallback;
  let clearedInterval;
  let intervalCount = 0;
  const intervalId = 'game-start-countdown';
  const dependencies = {
    computed,
    ref,
    watch: (source, callback) => watchers.push(callback),
    onMounted: callback => mountedCallbacks.push(callback),
    onBeforeUnmount: callback => unmountedCallbacks.push(callback),
    DateTime: {
      isDateTime: LuxonDateTime.isDateTime,
      now: () => ({toMillis: () => nowTimestamp})
    },
    setInterval: callback => {
      intervalCallback = callback;
      intervalCount++;
      return intervalId;
    },
    clearInterval: id => {
      clearedInterval = id;
    }
  };
  const code = readFileSync(filename, 'utf8')
      .replace(/^import .*;?$/gm, '')
      .replace('export function useGameStartCountdown', 'return function useGameStartCountdown');
  const useGameStartCountdown = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  const state = useGameStartCountdown(getGameStartTs);

  return {
    state,
    mountedCallbacks,
    unmountedCallbacks,
    mount: () => mountedCallbacks.forEach(callback => callback()),
    unmount: () => unmountedCallbacks.forEach(callback => callback()),
    tick: () => intervalCallback(),
    notifyWatchers: () => watchers.forEach(callback => callback()),
    setNow: timestamp => {
      nowTimestamp = timestamp;
    },
    getClearedInterval: () => clearedInterval,
    getIntervalCount: () => intervalCount,
    intervalId
  };
}

/** Creates dashboard setup state using the shared countdown composable. */
function createDashboard(gameStartTs, initialTime) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/dashboard/DashboardRoot.vue');
  const receptionStore = {gameId: 'game-1', setHelpUrl() {}};
  const gameplayStore = {gameplay: {scheduling: {gameStartTs}}};
  const countdown = createCountdown(() => gameplayStore.gameplay.scheduling.gameStartTs, initialTime);
  const dependencies = {
    computed,
    ref,
    onMounted: callback => countdown.mountedCallbacks.push(callback),
    onBeforeUnmount: callback => countdown.unmountedCallbacks.push(callback),
    useGameplayStore: () => gameplayStore,
    useReceptionStore: () => receptionStore,
    useGameStartCountdown: () => countdown.state,
    CallActiveWarningBanner: {},
    FerroCard: {},
    RankingList: {},
    GameStartCountdown: {},
    faDownload: {},
    FontAwesomeIcon: {},
    FerropolyClock: {},
    GameLogCard: {},
    DashboardChallenges: {}
  };
  const state = createComponent(filename, dependencies);

  return {
    state,
    ...countdown
  };
}

test('Dashboard shows the countdown until the start and ranking at the start boundary', () => {
  const startTimestamp = 1_800_000_000_000;
  const dashboard = createDashboard(LuxonDateTime.fromMillis(startTimestamp), startTimestamp - 9_001);

  assert.equal(dashboard.state.showStartCountdown.value, true);
  assert.equal(dashboard.state.remainingSeconds.value, 10);

  dashboard.mount();
  dashboard.setNow(startTimestamp);
  dashboard.tick();

  assert.equal(dashboard.state.showStartCountdown.value, false);
  assert.equal(dashboard.state.remainingSeconds.value, 0);
  dashboard.unmount();
  assert.equal(dashboard.getClearedInterval(), dashboard.intervalId);
});

test('Dashboard keeps the ranking for missing, invalid, and past start times', () => {
  const now = 1_800_000_000_000;
  const missing = createDashboard(undefined, now);
  const invalid = createDashboard(LuxonDateTime.invalid('invalid start'), now);
  const past = createDashboard(LuxonDateTime.fromMillis(now - 1), now);

  assert.equal(missing.state.showStartCountdown.value, false);
  assert.equal(invalid.state.showStartCountdown.value, false);
  assert.equal(past.state.showStartCountdown.value, false);
});

test('Countdown formats durations longer than 24 hours', () => {
  const startTimestamp = 1_800_000_000_000;
  const countdown = createCountdown(
      () => LuxonDateTime.fromMillis(startTimestamp), startTimestamp - 5 * 24 * 60 * 60 * 1000 - 3 * 60 * 60 * 1000);

  assert.equal(countdown.state.showDays.value, true);
  assert.equal(countdown.state.daysText.value, 'in 5 Tagen');
});

test('Countdown uses the singular day and returns to a clock at 24 hours', () => {
  const startTimestamp = 1_800_000_000_000;
  const countdown = createCountdown(
      () => LuxonDateTime.fromMillis(startTimestamp), startTimestamp - 25 * 60 * 60 * 1000);

  assert.equal(countdown.state.showDays.value, true);
  assert.equal(countdown.state.daysText.value, 'in 1 Tag');

  countdown.mount();
  countdown.setNow(startTimestamp - 24 * 60 * 60 * 1000);
  countdown.tick();

  assert.equal(countdown.state.showDays.value, false);
  assert.equal(countdown.state.hours.value, '24');
  assert.equal(countdown.state.minutes.value, '00');
  assert.equal(countdown.state.seconds.value, '00');
  countdown.unmount();
});

test('Reception countdown template shows either days or the clock', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/dashboard/GameStartCountdown.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'game-start-countdown'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'game-start-countdown',
    compilerOptions: {bindingMetadata: script.bindings}});

  assert.deepEqual(template.errors, []);
  assert.match(descriptor.template.content, /v-if="showDays"[\s\S]*\{\{ daysText \}\}[\s\S]*v-else[\s\S]*\{\{ hours \}\}:\{\{ minutes \}\}:\{\{ seconds \}\}/);
});

test('Check-in countdown is a separate green tile and uses its reactive start-time prop', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/CheckInGameStartCountdown.vue');
  const props = reactive({gameStartTs: undefined});
  let getGameStartTs;
  const state = {
    showStartCountdown: computed(() => true),
    showDays: computed(() => false),
    daysText: computed(() => 'in 5 Tagen'),
    hours: computed(() => '05'),
    minutes: computed(() => '04'),
    seconds: computed(() => '03')
  };
  const componentState = createComponent(filename, {
    useGameStartCountdown: getStartTs => {
      getGameStartTs = getStartTs;
      return state;
    }
  }, props);

  assert.equal(getGameStartTs(), undefined);
  props.gameStartTs = LuxonDateTime.fromMillis(1_800_000_000_000);
  assert.equal(getGameStartTs(), props.gameStartTs);
  assert.equal(componentState.showStartCountdown, state.showStartCountdown);

  const {descriptor} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.ok(descriptor.template.content.includes('v-if="showStartCountdown"'));
  assert.ok(descriptor.template.content.includes('bg-green-100'));
  assert.ok(!descriptor.template.content.includes('Spielstart'));
  assert.ok(descriptor.template.content.includes('<p class="text-center">Das Spiel startet in</p>'));
  assert.match(descriptor.template.content, /v-if="showDays"[\s\S]*\{\{ daysText \}\}[\s\S]*v-else[\s\S]*\{\{ hours \}\}:\{\{ minutes \}\}:\{\{ seconds \}\}/);
});

test('Countdown starts when the start time loads asynchronously and stops at the boundary', () => {
  const startTimestamp = 1_800_000_000_000;
  const startTime = ref(undefined);
  const countdown = createCountdown(() => startTime.value, startTimestamp - 1_000);

  countdown.mount();
  assert.equal(countdown.getIntervalCount(), 0);

  startTime.value = LuxonDateTime.fromMillis(startTimestamp);
  countdown.notifyWatchers();
  assert.equal(countdown.state.showStartCountdown.value, true);
  assert.equal(countdown.getIntervalCount(), 1);

  countdown.setNow(startTimestamp);
  countdown.tick();
  assert.equal(countdown.state.showStartCountdown.value, false);
  assert.equal(countdown.getClearedInterval(), countdown.intervalId);

  countdown.unmount();
  assert.equal(countdown.getClearedInterval(), countdown.intervalId);
});

test('Countdown clears its active timer when the component unmounts', () => {
  const startTimestamp = 1_800_000_000_000;
  const countdown = createCountdown(
      () => LuxonDateTime.fromMillis(startTimestamp), startTimestamp - 1_000);

  countdown.mount();
  assert.equal(countdown.getIntervalCount(), 1);

  countdown.unmount();
  assert.equal(countdown.getClearedInterval(), countdown.intervalId);
});