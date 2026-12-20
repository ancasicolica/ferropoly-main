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
    computed, ref, watch, ContributionEditor: {}, ChallengeOverview: {}, ContributionCard: {}
  });
  assert.equal(state.teamName('team'), 'Teamname');
  state.selectedId.value = 'one';
  assert.equal(state.selectedContribution.value._id, contribution._id);
  store.value.currentChallenge = {contributions: []};
  await nextTick();
  assert.equal(state.selectedId.value, null);
  assert.equal(state.selectedContribution.value, undefined);
});

test('Beitrag ersetzt Übersicht und Bilder öffnen den Zoom-Viewer', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges/ChallengeHandler.vue');
  const source = readFileSync(filename, 'utf8');
  assert.match(source, /<template v-if="!selectedContribution">/);
  assert.match(source, /<ContributionEditor v-else/);
  assert.match(source, /@close="closeContribution"/);
  assert.match(source, /overflow-y:\s*auto/);
  assert.doesNotMatch(source, /<Dialog/);
  const editorSource = readFileSync(path.join(path.dirname(filename), 'ContributionEditor.vue'), 'utf8');
  assert.match(editorSource, /<PicturePreview/);
  assert.match(editorSource, /@click="selectedPicture = pictureFor\(entry\.picBucketId\)"/);
  assert.match(editorSource, /:src="selectedPicture\?\.url"/);
  assert.match(editorSource, /@click="\$emit\('close'\)">Speichern/);
  assert.match(editorSource, /@click="\$emit\('close'\)">Abbrechen/);
  assert.doesNotMatch(editorSource, /overflow-y:\s*auto/);
  const state = component('ChallengeHandler.vue', {
    useChallengesStore: () => ({currentChallenge: {contributions: []}}),
    useTeamsStore: () => ({}), computed, ref, watch, ContributionEditor: {}, ChallengeOverview: {}, ContributionCard: {}
  });
  state.selectedId.value = 'one';
  state.closeContribution();
  assert.equal(state.selectedId.value, null);
  const editor = component('ContributionEditor.vue', {
    usePicBucketStore: () => ({pictures: [{_id: 'pic', url: '/pic'}]}), ref, PicturePreview: {}
  }, {contribution: {}, teamName: 'Team'});
  assert.equal(editor.pictureFor('pic').url, '/pic');
  assert.equal(editor.formatDate(null), '–');
});

test('Challenge-Seite begrenzt die Höhe und vermeidet verschachtelte Scrollbereiche', () => {
  const directory = path.join(__dirname, '../../../webapp-v4/apps/reception/components');
  const root = readFileSync(path.join(directory, 'ReceptionRoot.vue'), 'utf8');
  const page = readFileSync(path.join(directory, 'challenges/ReceptionChallengesRoot.vue'), 'utf8');
  assert.match(root, /\$route\.name === 'challenges'/);
  assert.match(root, /height:\s*100dvh/);
  assert.doesNotMatch(page, /height:\s*100dvh/);
  assert.match(page, /\.challenges-list\s*\{[^}]*display:\s*flex/s);
  assert.doesNotMatch(page, /\.challenges-list\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(page, /\.challenges-list-content\s*\{[^}]*flex:\s*1/s);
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