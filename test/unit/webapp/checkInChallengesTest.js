const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript, compileTemplate} = require('@vue/compiler-sfc');
const {computed, ref} = require('vue');
const path = require('node:path');

function createCheckInChallenge(challenge, dependencies) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/challenges/CheckInChallenge.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'check-in-challenge'});
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return component.setup({challenge}, {expose() {}});
}

function createReviewState(review = null, contributions = [{text: 'Unser Beitrag'}]) {
  return createCheckInChallenge({
    contributions: [{contributions, review}]
  }, {
    Challenge: class {},
    formatGameTime: () => '',
    formatPrice: () => '',
    formatTimestampAsAgo: () => '',
    computed,
    onMounted() {},
    onUnmounted() {},
    ref,
    axios: {},
    useToast: () => ({add() {}}),
    Message: {},
    useCheckInStore: () => ({team: {uuid: 'team-1'}}),
    useChallengesStore: () => ({gameId: 'game-1'}),
    ChallengeContribution: class {},
    getAuthToken: async () => '',
    CheckInChallengeTextForm: {},
    CheckInChallengePictures: {},
    CheckInChallengeTextList: {}
  });
}

function createCheckInChallenges(dependencies) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/challenges/CheckInChallenges.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'check-in-challenges'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'check-in-challenges',
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return component.setup({}, {expose() {}, emit() {}});
}

/** Compiles the dashboard component and exposes its setup state for assertions. */
function createChallengeDashboard(dependencies) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/dashboard/ChallengeOnDashboard.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'check-in-challenge-dashboard'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'check-in-challenge-dashboard',
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return {state: component.setup({}, {expose() {}}), template: descriptor.template.content};
}

/** Compiles the check-in root component and exposes its setup state for assertions. */
function createCheckInRoot(dependencies) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/CheckInRoot.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'check-in-root'});
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function(...Object.keys(dependencies), code)(...Object.values(dependencies));
  return component.setup({}, {expose() {}});
}

function createCheckInRootDependencies({challenges = [], contributions = [], toastMessages = [], onMounted = () => {}, onCleanChallenges = () => {}} = {}) {
  const store = {
    challenges,
    addChallenge() {},
    cleanChallenges: onCleanChallenges,
    fetchCurrentChallenges: async () => {},
    loadContributions: async () => contributions
  };

  return {
    MenuBar: {},
    ProgressSpinner: {},
    CheckInUpload: {},
    CheckInGameStartCountdown: {},
    onMounted,
    provide() {},
    ref: value => ({value}),
    useCheckInStore: () => ({team: {uuid: 'team-1'}}),
    get: (object, key, fallback) => object?.[key] ?? fallback,
    last: values => values.at(-1),
    split: value => value.split('/'),
    window: {location: {pathname: '/check-in/game-1'}},
    DateTime: {now: () => ({diff: () => ({as: () => 0})})},
    getReceptionSocket: () => ({}),
    useTeamsStore: () => ({}),
    usePropertyStore: () => ({}),
    useGameplayStore: () => ({}),
    useTeamAccountStore: () => ({}),
    usePicBucketStore: () => ({}),
    useRulesStore: () => ({}),
    useCronJobStore: () => ({}),
    useTravelLogStore: () => ({}),
    useSocketStore: () => ({}),
    useGeoLocationStore: () => ({}),
    geograph: {},
    Toast: {},
    useToast: () => ({add: message => toastMessages.push(message)}),
    useChallengesStore: () => store,
    CHALLENGE_START: 'challenge-start',
    CHALLENGE_HALF_TIME: 'challenge-half-time',
    CHALLENGE_END: 'challenge-end',
    Challenge: class {},
    formatPrice: () => '',
    console: {log() {}, error() {}},
    store
  };
}

test('check-in root places its game-start countdown before the upload and dashboard', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/check-in/components/CheckInRoot.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'check-in-root-countdown'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'check-in-root-countdown',
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);

  const containerIndex = descriptor.template.content.indexOf('class="ferropoly-container"');
  const countdownIndex = descriptor.template.content.indexOf('<CheckInGameStartCountdown');
  const uploadIndex = descriptor.template.content.indexOf('<CheckInUpload');
  const dashboardIndex = descriptor.template.content.indexOf('<router-view');

  assert.ok(countdownIndex > containerIndex);
  assert.ok(countdownIndex < uploadIndex);
  assert.ok(countdownIndex < dashboardIndex);
  assert.ok(descriptor.template.content.includes(':game-start-ts="gameplayStore.gameplay?.scheduling?.gameStartTs"'));
});

test('check-in half-time and end notifications depend only on this team contribution to that challenge', () => {
  const toastMessages = [];
  let cleanCount = 0;
  const teamContribution = {teamId: 'team-1', contributions: [{text: 'Einreichung'}]};
  const otherChallenge = {_id: 'other-challenge', contributions: [teamContribution]};
  const targetChallenge = {_id: 'target-challenge', contributions: [teamContribution]};
  const dependencies = createCheckInRootDependencies({
    challenges: [otherChallenge, targetChallenge],
    toastMessages,
    onCleanChallenges: () => { cleanCount++; }
  });
  const state = createCheckInRoot(dependencies);

  state.onChallenges({type: 'challenge-half-time', challenge: {_id: targetChallenge._id, title: 'Target'}});
  assert.equal(toastMessages.length, 0);

  targetChallenge.contributions = [{teamId: 'team-2', contributions: [{text: 'Fremder Beitrag'}]}];
  state.onChallenges({type: 'challenge-half-time', challenge: {_id: targetChallenge._id, title: 'Target'}});
  state.onChallenges({type: 'challenge-end', challenge: {_id: targetChallenge._id, title: 'Target'}});
  assert.equal(toastMessages.length, 2);

  targetChallenge.contributions = [{teamId: 'team-1', contributions: []}];
  state.onChallenges({type: 'challenge-end', challenge: {_id: targetChallenge._id, title: 'Target'}});
  assert.equal(toastMessages.length, 3);

  targetChallenge.contributions = [teamContribution];
  state.onChallenges({type: 'challenge-end', challenge: {_id: targetChallenge._id, title: 'Target'}});
  assert.equal(toastMessages.length, 3);
  assert.equal(cleanCount, 3);
});

test('check-in loads team contributions before connecting and continues if loading fails', async () => {
  let mounted;
  const calls = [];
  const staticData = {
    teams: [], gameplay: {}, rules: {}, pricelist: [],
    team: {uuid: 'team-1'}, socketUrl: 'socket', authToken: {id: 'token'}
  };
  const dependencies = createCheckInRootDependencies({onMounted: callback => { mounted = callback; }});
  dependencies.useCheckInStore = () => ({
    team: null,
    fetchStaticData: async gameId => {
      assert.equal(gameId, 'game-1');
      return staticData;
    }
  });
  dependencies.useChallengesStore = () => ({
    challenges: [],
    addChallenge() {},
    cleanChallenges() {},
    fetchCurrentChallenges: async gameId => calls.push(['fetch', gameId]),
    loadContributions: async filters => {
      calls.push(['contributions', filters]);
      throw new Error('offline');
    }
  });
  dependencies.useTeamsStore = () => ({setTeams() {}});
  dependencies.useGameplayStore = () => ({init() {}});
  dependencies.useRulesStore = () => ({setRules() {}});
  dependencies.usePropertyStore = () => ({init: async () => {}, update: async () => {}});
  dependencies.useTeamAccountStore = () => ({loadTeamAccountEntries: async () => {}});
  dependencies.usePicBucketStore = () => ({fetchPictures: async () => {}});
  dependencies.useGeoLocationStore = () => ({init() {}});
  dependencies.useCronJobStore = () => ({fetch: async () => {}});
  dependencies.useTravelLogStore = () => ({fetchLog: async () => {}});
  dependencies.geograph = {on() {}};
  dependencies.getReceptionSocket = () => ({
    initSocket: () => calls.push(['socket']),
    socket: {on() {}}
  });

  createCheckInRoot(dependencies);
  mounted();
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(calls, [
    ['fetch', 'game-1'],
    ['contributions', {teamId: 'team-1'}],
    ['socket']
  ]);
});

test('Check-in stores the current team contribution on its challenge', async () => {
  const challenge = {_id: 'challenge-1', contributions: []};
  const teamContribution = {_id: 'contribution-1', challengeId: challenge._id, teamId: 'team-1', contributions: [{text: 'Unser Beitrag'}]};
  const state = createCheckInChallenge(challenge, {
    Challenge: class {},
    formatGameTime: () => '',
    formatPrice: () => '',
    formatTimestampAsAgo: () => '',
    computed,
    onMounted() {},
    onUnmounted() {},
    ref,
    axios: {},
    useToast: () => ({add() {}}),
    Message: {},
    useCheckInStore: () => ({team: {uuid: 'team-1'}}),
    useChallengesStore: () => ({
      gameId: 'game-1',
      loadContributions: async filters => {
        assert.deepEqual(filters, {challengeId: challenge._id, teamId: 'team-1'});
        return [teamContribution];
      }
    }),
    ChallengeContribution: class {
      constructor(item) { Object.assign(this, item); }
    },
    getAuthToken: async () => '',
    CheckInChallengeTextForm: {},
    CheckInChallengePictures: {},
    CheckInChallengeTextList: {}
  });

  await state.fetchChallengeContributions();

  assert.deepEqual(challenge.contributions, [teamContribution]);
  assert.deepEqual(state.challengeContributions.value, [{text: 'Unser Beitrag'}]);
});

test('Check-in exposes whether a challenge contribution was accepted or rejected', () => {
  const accepted = createReviewState({accomplished: true, reward: 1000});
  const rejected = createReviewState({accomplished: false, reward: 0});
  const pending = createReviewState();
  const empty = createReviewState(null, []);
  const reviewInProgress = createReviewState({accomplished: undefined, reward: 0});

  assert.equal(accepted.isChallengeAccomplished.value, true);
  assert.equal(accepted.accomplishedReward.value, 1000);
  assert.equal(accepted.isChallengeRejected.value, false);
  assert.equal(accepted.hasContributionPendingReview.value, false);
  assert.equal(rejected.isChallengeAccomplished.value, false);
  assert.equal(rejected.isChallengeRejected.value, true);
  assert.equal(rejected.hasContributionPendingReview.value, false);
  assert.equal(pending.isChallengeAccomplished.value, false);
  assert.equal(pending.isChallengeRejected.value, false);
  assert.equal(pending.hasContributionPendingReview.value, true);
  assert.equal(empty.hasContributionPendingReview.value, false);
  assert.equal(reviewInProgress.hasContributionPendingReview.value, false);
});

test('Check-in lists completed challenges only when this team has contributed', async () => {
  const activeChallenge = {_id: 'active'};
  const challengesStore = {
    gameId: 'game-1',
    challenges: [activeChallenge],
    async fetchCurrentChallenges() {},
    async loadContributions(filters) {
      contributionRequests.push(filters);
      return teamContributions;
    }
  };
  const endedChallenges = [
    {_id: 'completed-with-contribution', schedule: {end: new Date(Date.now() - 1000)}},
    {_id: 'completed-without-contribution', schedule: {end: new Date(Date.now() - 1000)}},
    {_id: 'not-yet-completed', schedule: {end: new Date(Date.now() + 60_000)}}
  ];
  let mounted;
  const teamContributions = [
    {_id: 'contribution-1', challengeId: 'completed-with-contribution', contributions: [{text: 'Unser Beitrag'}]},
    {_id: 'contribution-2', challengeId: 'completed-without-contribution', contributions: []}
  ];
  const contributionRequests = [];
  const state = createCheckInChallenges({
    axios: {get: async url => {
      assert.equal(url, '/challenges/all/game-1');
      return {data: endedChallenges};
    }},
    computed,
    onMounted: callback => { mounted = callback; },
    ref,
    useCheckInStore: () => ({team: {uuid: 'team-1'}}),
    useChallengesStore: () => challengesStore,
    CheckInChallenge: {}
  });

  assert.equal(state.showCompletedChallenges.value, false);
  await mounted();

  assert.deepEqual(state.activeChallenges.value, [activeChallenge]);
  assert.deepEqual(state.completedChallenges.value.map(challenge => challenge._id), ['completed-with-contribution']);
  assert.equal(state.completedChallenges.value[0].teamContributionsLoaded, true);
  assert.deepEqual(state.completedChallenges.value[0].contributions, [teamContributions[0]]);
  assert.deepEqual(contributionRequests, [{teamId: 'team-1'}]);
});

test('Check-in dashboard shows active challenges first and counts submitted team contributions in progress', async () => {
  let mounted;
  const currentTime = Date.now();
  const activeChallenges = ref([]);
  const challenges = [
    {_id: 'fulfilled'},
    {_id: 'rejected'},
    {_id: 'pending', schedule: {start: new Date(currentTime - 120_000), end: new Date(currentTime - 60_000)}},
    {_id: 'active', schedule: {start: new Date(currentTime - 60_000), end: new Date(currentTime + 60_000)}},
    {_id: 'active-with-contribution', schedule: {start: new Date(currentTime - 60_000), end: new Date(currentTime + 60_000)}},
    {_id: 'active-with-empty-contribution', schedule: {start: new Date(currentTime - 60_000), end: new Date(currentTime + 60_000)}},
    {_id: 'expired', schedule: {start: new Date(currentTime - 120_000), end: new Date(currentTime - 60_000)}}
  ];
  const contributions = [
    {challengeId: 'fulfilled', review: {accomplished: true}, contributions: [{text: 'Erfüllt'}]},
    {challengeId: 'rejected', review: {accomplished: false}, contributions: [{text: 'Nicht erfüllt'}]},
    {challengeId: 'pending', review: null, contributions: [{text: 'Noch offen'}]},
    {challengeId: 'active-with-contribution', review: null, contributions: [{text: 'Noch offen'}]},
    {challengeId: 'active-with-empty-contribution', review: null, contributions: []},
    {challengeId: 'expired', review: null, contributions: []}
  ];
  const challengesStore = {
    gameId: 'game-1',
    get challenges() {
      return activeChallenges.value;
    },
    loadContributions: async filters => {
      assert.deepEqual(filters, {teamId: 'team-1'});
      return contributions;
    }
  };
  const {state, template} = createChallengeDashboard({
    axios: {get: async url => {
      assert.equal(url, '/challenges/all/game-1');
      return {data: challenges};
    }},
    computed,
    onMounted: callback => { mounted = callback; },
    ref,
    useCheckInStore: () => ({team: {uuid: 'team-1'}}),
    useChallengesStore: () => challengesStore
  });

  await mounted();

  assert.deepEqual(state.challengeCounts.value, {active: 0, fulfilled: 1, notFulfilled: 1, inProgress: 2});
  activeChallenges.value = challenges.filter(challenge => ['active', 'active-with-contribution', 'active-with-empty-contribution'].includes(challenge._id));
  assert.deepEqual(state.challengeCounts.value, {active: 3, fulfilled: 1, notFulfilled: 1, inProgress: 2});
  assert.ok(template.indexOf('Challenges aktiv') < template.indexOf('Erfüllt'));
  assert.ok(template.indexOf('Erfüllt') < template.indexOf('Nicht erfüllt'));
  assert.ok(template.indexOf('Nicht erfüllt') < template.indexOf('In Bearbeitung'));
  assert.match(template, /Challenges aktiv/);
  assert.match(template, /Erfüllt/);
  assert.match(template, /Nicht erfüllt/);
  assert.match(template, /In Bearbeitung/);
});