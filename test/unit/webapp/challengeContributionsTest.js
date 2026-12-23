const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = readFileSync(path.join(__dirname, '../../../webapp-v4/common/store/challengesStore.js'), 'utf8');
const script = source.replace(/^import .*;?\s*$/gm, '').replace('export const useChallengesStore = ', 'const useChallengesStore = ');

class TestChallenge {
  constructor(challenge = {}) {
    Object.assign(this, challenge);
  }
}

class TestChallengeContribution {
  constructor(item) {
    Object.assign(this, item);
  }
}

function createStore(axios) {
  const dependencies = {
    defineStore: (name, definition) => definition,
    computed: getter => ({get value() { return getter(); }}),
    ref: value => ({value}),
    axios,
    Challenge: TestChallenge,
    ChallengeContribution: TestChallengeContribution,
    createNewChallenge: () => new TestChallenge(),
    onGameDate: () => null,
    defaultChallengeStart: () => null,
    challengeEndForDuration: () => null,
    getAuthToken: async () => null,
    createChallengeTracker: () => ({markSaved() {}, isUnsaved: () => false})
  };
  const definition = new Function('deps', `const {${Object.keys(dependencies).join(',')}} = deps; ${script}\nreturn useChallengesStore;`)(dependencies);
  return definition();
}

test('loadContributions loads and maps all game contributions', async () => {
  let requestedUrl;
  const store = createStore({get: async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', challengeId: 'challenge-1'}]};
  }});
  store.gameId.value = 'game/1';

  const contributions = await store.loadContributions();

  assert.equal(requestedUrl, '/challengeContribute/game%2F1');
  assert.ok(contributions[0] instanceof TestChallengeContribution);
  assert.equal(contributions[0].challengeId, 'challenge-1');
});

test('loadContributions filters to a challenge and team for Check-In', async () => {
  let requestedUrl;
  const store = createStore({get: async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', teamId: 'team/1', contributions: [{text: 'Text'}]}]};
  }});
  store.gameId.value = 'game/1';

  const contributions = await store.loadContributions({challengeId: 'challenge/1', teamId: 'team/1'});

  assert.equal(requestedUrl, '/challengeContribute/game%2F1/challenge%2F1/team%2F1');
  assert.equal(contributions[0].contributions[0].text, 'Text');
});

test('loadContributions filters to a team across all challenges', async () => {
  let requestedUrl;
  const store = createStore({get: async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', teamId: 'team/1', challengeId: 'challenge-1'}]};
  }});
  store.gameId.value = 'game/1';

  const contributions = await store.loadContributions({teamId: 'team/1'});

  assert.equal(requestedUrl, '/challengeContribute/game%2F1/team/team%2F1');
  assert.equal(contributions[0].challengeId, 'challenge-1');
});

test('loadContributions updates matching challenges in the store and preserves other teams', async () => {
  const teamContribution = {_id: 'team-contribution', teamId: 'team-1', challengeId: 'challenge-1'};
  const firstChallenge = new TestChallenge({
    _id: 'challenge-1',
    contributions: [{_id: 'other-team', teamId: 'team-2', challengeId: 'challenge-1'}]
  });
  const secondChallenge = new TestChallenge({
    _id: 'challenge-2',
    contributions: [{_id: 'stale-team', teamId: 'team-1', challengeId: 'challenge-2'}]
  });
  const store = createStore({get: async () => ({data: [teamContribution]})});
  store.gameId.value = 'game-1';
  store.challenges.value = [firstChallenge, secondChallenge];

  await store.loadContributions({teamId: 'team-1'});

  assert.deepEqual(firstChallenge.contributions.map(item => item._id), ['other-team', 'team-contribution']);
  assert.deepEqual(secondChallenge.contributions, []);
  assert.equal(firstChallenge.teamContributionsLoaded, true);
  assert.equal(secondChallenge.teamContributionsLoaded, true);
});

test('loadContributions returns an empty list without a game ID', async () => {
  const store = createStore({get: async () => { throw new Error('Request should not be made'); }});

  assert.deepEqual(await store.loadContributions(), []);
});