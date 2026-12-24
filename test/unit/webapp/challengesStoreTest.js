const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const path = require('node:path');
const {computed, ref, toRaw} = require('vue');

const source = readFileSync(path.join(__dirname, '../../../webapp-v4/common/store/challengesStore.js'), 'utf8');
const script = source.replace(/^import .*;?\s*$/gm, '').replace('export const useChallengesStore = ', 'const useChallengesStore = ');

class TestChallenge {
  constructor(challenge = {}) {
    Object.assign(this, challenge);
    this.schedule = {...challenge.schedule};
  }
}

function createStore() {
  const dependencies = {
    defineStore: (name, definition) => definition,
    computed,
    ref,
    axios: {},
    Challenge: TestChallenge,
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

test('adds a challenge and removes expired challenges', () => {
  const store = createStore();
  const expired = new TestChallenge({_id: 'expired', schedule: {end: new Date(Date.now() - 1000)}});
  const active = new TestChallenge({_id: 'active', schedule: {end: new Date(Date.now() + 60_000)}});
  const added = {_id: 'added', schedule: {end: new Date(Date.now() + 120_000)}};
  store.challenges.value = [expired, active];
  store.currentChallenge.value = expired;

  store.addChallenge(added);

  assert.deepEqual(store.challenges.value.map(challenge => challenge._id), ['active', 'added']);
  assert.ok(store.challenges.value[1] instanceof TestChallenge);
  assert.equal(toRaw(store.currentChallenge.value), active);
});

test('does not retain an expired challenge passed to addChallenge', () => {
  const store = createStore();

  store.addChallenge({_id: 'expired', schedule: {end: new Date(Date.now() - 1000)}});

  assert.deepEqual(store.challenges.value, []);
});

test('cleanChallenges removes expired challenges and updates the current challenge', () => {
  const store = createStore();
  const expired = new TestChallenge({_id: 'expired', schedule: {end: new Date(Date.now() - 1000)}});
  const active = new TestChallenge({_id: 'active', schedule: {end: new Date(Date.now() + 60_000)}});
  store.challenges.value = [expired, active];
  store.currentChallenge.value = expired;

  store.cleanChallenges();

  assert.deepEqual(store.challenges.value, [active]);
  assert.equal(toRaw(store.currentChallenge.value), active);
});

test('reviewsRequired reacts when a contribution is reviewed', () => {
  const store = createStore();
  store.challenges.value = [{
    contributions: [{
      contributions: [{text: 'Proof'}],
      review: null,
      reviewRequired() {
        return this.contributions.length > 0 && this.review === null;
      }
    }]
  }];

  assert.equal(store.reviewsRequired.value, 1);

  store.challenges.value[0].contributions[0].review = {accomplished: true};

  assert.equal(store.reviewsRequired.value, 0);
});