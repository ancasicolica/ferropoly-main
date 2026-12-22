const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript} = require('@vue/compiler-sfc');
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
    useChallengesStore: () => ({gameId: 'game-1'}),
    ChallengeContribution: class {
      constructor(item) { Object.assign(this, item); }
    },
    getAuthToken: async () => '',
    loadContributions: async (gameId, filters) => {
      assert.equal(gameId, 'game-1');
      assert.deepEqual(filters, {challengeId: challenge._id, teamId: 'team-1'});
      return [teamContribution];
    },
    CheckInChallengeTextForm: {},
    CheckInChallengePictures: {},
    CheckInChallengeTextList: {}
  });

  await state.fetchChallengeContributions();

  assert.deepEqual(challenge.contributions, [teamContribution]);
  assert.deepEqual(state.challengeContributions.value, [{text: 'Unser Beitrag'}]);
});