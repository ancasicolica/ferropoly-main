const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript, compileTemplate} = require('@vue/compiler-sfc');
const {computed, ref, watch, nextTick} = require('vue');
const path = require('node:path');

function component(name, dependencies, props = {}) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges', name);
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: name});
  const template = compileTemplate({source: descriptor.template.content, filename, id: name,
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  return new Function(...Object.keys(dependencies), code)(...Object.values(dependencies)).setup(props, {expose() {}});
}

test('Empfang lädt und aktualisiert Beiträge aller Challenges und meldet Fehler', async () => {
  const challenges = [{_id: 'a'}, {_id: 'b'}];
  const store = {gameId: 'game/1', challenges};
  let fail = false;
  let picturesLoaded = 0;
  class Contribution { constructor(item) { Object.assign(this, item); } }
  const state = component('ReceptionChallengesRoot.vue', {
    ChallengesList: {}, ChallengeHandler: {}, useChallengesStore: () => store,
    ChallengeContribution: Contribution, usePicBucketStore: () => ({fetchPictures: async () => { picturesLoaded++; }}),
    onMounted() {}, ref, axios: {get: async url => {
      assert.equal(url, '/challengeContribute/game%2F1');
      if (fail) throw new Error('offline');
      return {data: [{_id: 'one', challengeId: 'a'}, {_id: 'two', challengeId: 'b'}]};
    }}
  });
  await state.loadContributions();
  assert.ok(challenges[0].contributions[0] instanceof Contribution);
  assert.equal(challenges[1].contributions[0]._id, 'two');
  assert.equal(picturesLoaded, 1);
  fail = true;
  const originalError = console.error;
  console.error = () => {};
  try { await state.loadContributions(); } finally { console.error = originalError; }
  assert.ok(state.loadError.value);
  assert.equal(state.loading.value, false);
});

test('Beitragsdetails folgen Auswahl, Medien und Challenge-Wechsel', async () => {
  const contribution = {_id: 'one', teamId: 'team', contributions: [], reviewRequired: () => true};
  const store = ref({currentChallenge: {contributions: [contribution]}});
  const state = component('ChallengeHandler.vue', {
    useChallengesStore: () => store.value, useTeamsStore: () => ({idToTeamName: () => 'Teamname'}),
    usePicBucketStore: () => ({pictures: [{_id: 'pic', url: '/pic'}]}),
    computed, ref, watch, Dialog: {}, ChallengeOverview: {}, ContributionCard: {}
  });
  assert.equal(state.teamName('team'), 'Teamname');
  assert.equal(state.pictureFor('pic').url, '/pic');
  assert.equal(state.formatDate(null), '–');
  state.selectedId.value = 'one';
  assert.equal(state.selectedContribution.value._id, contribution._id);
  store.value.currentChallenge = {contributions: []};
  await nextTick();
  assert.equal(state.selectedId.value, null);
  assert.equal(state.selectedContribution.value, undefined);
});

test('Challenge-Übersicht zeigt ausgewählte Nachweise und behandelt fehlende Angaben', () => {
  const props = ref({challenge: {proof: {picture: true, call: false, text: true}}}).value;
  const state = component('ChallengeOverview.vue', {
    computed, formatGameTime: () => '', formatTimestampAsAgo: () => ''
  }, props);
  assert.deepEqual(state.proofOptions.value.map(option => option.label), ['Foto', 'Text']);
  props.challenge.proof = {video: true};
  assert.deepEqual(state.proofOptions.value.map(option => option.label), ['Video']);
  props.challenge.proof = {picture: true, video: true, call: true, text: true};
  assert.deepEqual(state.proofOptions.value.map(option => option.label), ['Foto', 'Video', 'Anruf', 'Text']);
  props.challenge.proof = undefined;
  assert.deepEqual(state.proofOptions.value, []);
  assert.equal(state.formatReward({min: 1000, max: 1000}), state.formatAmount(1000));
  component('ContributionCard.vue', {}, {contribution: {}, teamName: 'Team'});
});