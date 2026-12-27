/**
 * Tests reception startup, live time boundaries and account recovery
 * Ferropoly Main
 * Created: 27.12.2026
 * Copyright © Ferropoly
 */

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const path = require('node:path');
const {compileScript, compileTemplate, parse} = require('@vue/compiler-sfc');
const {computed, reactive, ref} = require('vue');
const {DateTime} = require('luxon');

/** Removes ES module imports so Vue and Pinia modules can be provided as test doubles. */
function removeImports(source) {
  return source.replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*/gm, '');
}

/** Loads a Pinia options store with reactive state and bound actions. */
function loadOptionsStore(filename, exportName, dependencies) {
  const source = removeImports(readFileSync(filename, 'utf8'))
      .replace(`export const ${exportName} =`, `const ${exportName} =`);
  const defineStore = (_id, options) => () => {
    const store = reactive(options.state());
    for (const [name, getter] of Object.entries(options.getters || {})) {
      Object.defineProperty(store, name, {get: () => getter(store), configurable: true});
    }
    for (const [name, action] of Object.entries(options.actions || {})) {
      store[name] = (...args) => action.apply(store, args);
    }
    return store;
  };
  return new Function('defineStore', ...Object.keys(dependencies), `${source}\nreturn ${exportName};`)(
      defineStore, ...Object.values(dependencies));
}

/** Loads a Pinia setup store with injected dependencies. */
function loadSetupStore(filename, exportName, dependencies) {
  const source = removeImports(readFileSync(filename, 'utf8'))
      .replace(`export const ${exportName} =`, `const ${exportName} =`);
  return new Function(...Object.keys(dependencies), `${source}\nreturn ${exportName};`)(
      ...Object.values(dependencies));
}

/** Compiles a Vue component and exposes its setup bindings for assertions. */
function createComponent(filename, dependencies) {
  const source = readFileSync(filename, 'utf8');
  const {descriptor, errors} = parse(source, {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: path.basename(filename)});
  const template = compileTemplate({source: descriptor.template.content, filename, id: path.basename(filename),
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = removeImports(script.content).replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return component.setup({}, {expose() {}, emit() {}});
}

/** Creates account records in the format returned by the team-account API. */
function accountEntry(id, teamId, timestamp) {
  return {
    _id: id,
    gameId: 'game-1',
    teamId,
    timestamp,
    transaction: {amount: 100, type: 'hourlyFee'}
  };
}

test('team account updates use the team cursor, overlap the exclusive API boundary and deduplicate', async () => {
  const filename = path.join(__dirname, '../../../webapp-v4/lib/store/TeamAccountStore.js');
  const requests = [];
  const responses = [
    {data: {accountData: [
      accountEntry('team-a-1', 'team-a', '2026-12-27T12:55:01.000Z'),
      accountEntry('team-b-1', 'team-b', '2026-12-27T12:55:00.000Z')
    ]}},
    {data: {accountData: [
      accountEntry('team-b-1', 'team-b', '2026-12-27T12:55:00.000Z'),
      accountEntry('team-b-2', 'team-b', '2026-12-27T12:55:01.000Z')
    ]}}
  ];
  const useTeamAccountStore = loadOptionsStore(filename, 'useTeamAccountStore', {
    axios: {get: async url => {
      requests.push(url);
      return responses.shift();
    }},
    useTeamsStore: () => ({idToTeamName: teamId => teamId}),
    useGameplayStore: () => ({}),
    DateTime
  });
  const store = useTeamAccountStore();

  await store.loadTeamAccountEntries('game-1');
  await store.loadTeamAccountEntries('game-1', 'team-b');

  const teamCursor = DateTime.fromISO('2026-12-27T12:55:00.000Z').minus({milliseconds: 1}).toISO();
  assert.ok(requests[1].endsWith(`/team-b/${teamCursor}`));
  assert.equal(store.records.get('team-b').length, 2);
  assert.equal(store.records.get('team-b').filter(entry => entry._id === 'team-b-1').length, 1);
  assert.equal(store.records.get('team-a').length, 1);
});

test('game activity follows the reception clock at the inclusive start and end boundaries', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/lib/store/GameplayStore.js');
  const useGameplayStore = loadOptionsStore(filename, 'useGameplayStore', {DateTime});
  const store = useGameplayStore();
  const start = DateTime.fromISO('2026-12-27T12:55:00.000Z');
  const end = start.plus({hours: 2});
  store.gameplay.scheduling.gameStartTs = start;
  store.gameplay.scheduling.gameEndTs = end;

  store.setCurrentTime(start.minus({milliseconds: 1}));
  assert.equal(store.gameActive, false);
  store.setCurrentTime(start);
  assert.equal(store.gameActive, true);
  store.setCurrentTime(end);
  assert.equal(store.gameActive, true);
  store.setCurrentTime(end.plus({milliseconds: 1}));
  assert.equal(store.gameActive, false);
});

test('challenge activity can be evaluated against the reception clock at both schedule boundaries', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/common/store/challengesStore.js');
  const useChallengesStore = loadSetupStore(filename, 'useChallengesStore', {
    defineStore: (_id, setup) => setup,
    computed,
    ref,
    axios: {get: async () => ({data: []})},
    Challenge: class {},
    createNewChallenge: () => ({}),
    ChallengeContribution: class {},
    onGameDate: value => value,
    defaultChallengeStart: () => null,
    challengeEndForDuration: () => null,
    getAuthToken: async () => '',
    createChallengeTracker: () => ({markSaved() {}, isUnsaved: () => false})
  });
  const store = useChallengesStore();
  const start = DateTime.fromISO('2026-12-27T12:55:00.000Z');
  const end = start.plus({minutes: 30});
  store.challenges.value = [{schedule: {start: start.toJSDate(), end: end.toJSDate()}}];

  assert.equal(store.isChallengeActiveAt(start.minus({milliseconds: 1}).toMillis()), false);
  assert.equal(store.isChallengeActiveAt(start.toMillis()), true);
  assert.equal(store.isChallengeActiveAt(end.toMillis()), true);
  assert.equal(store.isChallengeActiveAt(end.plus({milliseconds: 1}).toMillis()), false);
});

test('next scheduled job is selected against an explicit reactive clock', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/lib/store/CronJobStore.js');
  const useCronJobStore = loadSetupStore(filename, 'useCronJobStore', {
    defineStore: (_id, setup) => setup,
    ref,
    axios: {get: async () => ({data: {cronJobs: []}})},
    DateTime
  });
  const store = useCronJobStore();
  const now = DateTime.fromISO('2026-12-27T12:55:00.000Z');
  store.cronJobs.value = [
    {type: 'start', timestamp: now.plus({seconds: 1})},
    {type: 'end', timestamp: now.plus({seconds: 2})}
  ];

  assert.equal(store.getNextCronJob(now).type, 'start');
  assert.equal(store.getNextCronJob(now.plus({seconds: 1})).type, 'end');
});

test('reception ticks the gameplay clock and reloads all team accounts after every socket connection', async () => {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/ReceptionRoot.vue');
  const mountedCallbacks = [];
  const unmountedCallbacks = [];
  const socketHandlers = new Map();
  const teamAccountCalls = [];
  const clockUpdates = [];
  let intervalCallback;
  let clearedInterval;
  const receptionSocket = {
    socket: null,
    initSocket() {
      this.socket = {
        on: (event, handler) => socketHandlers.set(event, handler),
        off: (event, handler) => {
          if (socketHandlers.get(event) === handler) {
            socketHandlers.delete(event);
          }
        }
      };
    }
  };
  const stores = {
    reception: {fetchStaticData: async () => ({
      teams: [],
      gameplay: {},
      rules: {},
      pricelist: {},
      socketUrl: 'socket',
      authToken: {id: 'token'},
      user: 'admin'
    })},
    chancellery: {},
    teams: {setTeams() {}},
    property: {async init() {}, async update() {}},
    gameplay: {
      init() {},
      setCurrentTime(time) {
        clockUpdates.push(time);
      }
    },
    teamAccount: {loadTeamAccountEntries: (...args) => {
      teamAccountCalls.push(args);
      return Promise.resolve();
    }},
    picBucket: {async fetchPictures() {}},
    rules: {setRules() {}},
    cronJob: {async fetch() {}},
    travelLog: {async fetchLog() {}},
    socket: {connected: false},
    challenges: {async fetchData() {}}
  };
  const dependencies = {
    MenuBar: {},
    Dialog: {},
    FontAwesomeIcon: {},
    Button: {},
    ProgressSpinner: {},
    FerroJumbotron: {},
    useReceptionStore: () => stores.reception,
    getReceptionSocket: () => receptionSocket,
    useChancelleryStore: () => stores.chancellery,
    useTeamsStore: () => stores.teams,
    usePropertyStore: () => stores.property,
    useGameplayStore: () => stores.gameplay,
    useTeamAccountStore: () => stores.teamAccount,
    usePicBucketStore: () => stores.picBucket,
    useRulesStore: () => stores.rules,
    useCronJobStore: () => stores.cronJob,
    useTravelLogStore: () => stores.travelLog,
    useSocketStore: () => stores.socket,
    useChallengesStore: () => stores.challenges,
    useChallengeContributions: () => ({loadContributions: async () => {}}),
    last: values => values[values.length - 1],
    split: (value, separator) => value.split(separator),
    get: (value, key, fallback) => value[key] ?? fallback,
    onMounted: callback => mountedCallbacks.push(callback),
    onBeforeUnmount: callback => unmountedCallbacks.push(callback),
    ref: value => ({value}),
    DateTime,
    window: {location: {pathname: '/reception/game-1'}, screen: {width: 1024}},
    setInterval: callback => {
      intervalCallback = callback;
      return 'reception-clock';
    },
    clearInterval: id => {
      clearedInterval = id;
    }
  };
  createComponent(filename, dependencies);

  mountedCallbacks.forEach(callback => callback());
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(typeof intervalCallback, 'function');
  assert.ok(clockUpdates.length >= 1);
  assert.equal(teamAccountCalls.length, 1);
  await socketHandlers.get('connected')();
  assert.equal(teamAccountCalls.length, 2);
  assert.deepEqual(teamAccountCalls[1], ['game-1']);

  intervalCallback();
  assert.ok(clockUpdates.length >= 2);
  unmountedCallbacks.forEach(callback => callback());
  assert.equal(clearedInterval, 'reception-clock');
  assert.equal(socketHandlers.has('connected'), false);
});