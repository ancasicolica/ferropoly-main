const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript, compileTemplate} = require('@vue/compiler-sfc');
const {computed, reactive, ref, watch, nextTick} = require('vue');
const path = require('node:path');

function component(name, dependencies, props = {}, emit = () => {}) {
  const filename = path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges', name);
  if (name === 'ChallengeHandler.vue' || name.endsWith('CallChallengeRoot.vue')) {
    const source = readFileSync(path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges/useContributionReview.js'), 'utf8');
    const code = source.replace(/^import .*;?$/gm, '').replace('export function useContributionReview', 'function useContributionReview');
    dependencies.useContributionReview = new Function('ref', 'axios', 'getAuthToken', `${code}\nreturn useContributionReview;`)(
      ref, dependencies.axios, dependencies.getAuthToken
    );
  }
  if (name === 'ReceptionChallengesRoot.vue' || name.endsWith('CallChallengeRoot.vue')) {
    dependencies.useChallengeContributions = (gameId, picBucketStore, options = {}) => {
      const contributions = ref([]);
      const loading = ref(false);
      const loadError = ref('');
      const loadContributions = async () => {
        if (options.skipWhileLoading && loading.value) return;
        if (options.clearOnLoad !== false) contributions.value = [];
        options.onLoadStart?.();
        loadError.value = '';
        const currentGameId = typeof gameId === 'function' ? gameId() : gameId;
        if (!currentGameId || (options.canLoad && !options.canLoad())) {
          loading.value = false;
          return;
        }
        loading.value = true;
        try {
          const loadedContributions = dependencies.fetchContributions
            ? await dependencies.fetchContributions(currentGameId)
            : (await dependencies.axios.get(`/challengeContribute/${encodeURIComponent(currentGameId)}`)).data
              .map(item => new dependencies.ChallengeContribution(item));
          await picBucketStore.fetchPictures({gameId: currentGameId});
          contributions.value = loadedContributions;
          options.onLoaded?.(loadedContributions);
        } catch (error) {
          console.error(error);
          loadError.value = 'Die Beiträge konnten nicht geladen werden.';
        } finally {
          loading.value = false;
        }
      };
      return {contributions, loading, loadError, loadContributions};
    };
  }
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: name});
  const template = compileTemplate({source: descriptor.template.content, filename, id: name,
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  return new Function(...Object.keys(dependencies), code)(...Object.values(dependencies)).setup(props, {expose() {}, emit});
}

test('Anruf zeigt nur Teambeiträge und speichert Bewertungen', async () => {
  const team = reactive({uuid: 'team', name: 'Team'});
  const stored = {_id: 'one', review: null};
  const challenges = [{_id: 'a', title: 'Challenge A', contributions: [stored]}, {_id: 'b', title: 'Challenge B'}];
  let fail = false;
  let posted;
  class Contribution { constructor(item) { Object.assign(this, item); } }
  const state = component('../call/challenge-tab/CallChallengeRoot.vue', {
    computed, ref, watch() {}, Button: {}, ContributionCard: {}, ContributionEditor: {},
    useReceptionStore: () => ({activeCall: {team}}),
    useChallengesStore: () => ({gameId: 'game', challenges}),
    usePicBucketStore: () => ({fetchPictures: async () => {}}),
    ChallengeContribution: Contribution, getAuthToken: async () => 'token',
    axios: {
      get: async () => ({data: [{_id: 'one', teamId: 'team', challengeId: 'a'}, {_id: 'two', teamId: 'other', challengeId: 'b'}]}),
      post: async (url, body) => { if (fail) throw new Error('offline'); posted = {url, body}; return {data: {review: {accomplished: true}}}; }
    }
  });
  await state.loadContributions();
  assert.equal(state.teamContributions.value.length, 1);
  assert.equal(state.teamContributions.value[0].challenge.title, 'Challenge A');
  state.selectedId.value = 'one';
  const selectedContribution = state.selected.value.contribution;
  fail = true;
  const originalError = console.error;
  console.error = () => {};
  try { await state.saveReview({accomplished: true, reward: 1000}); } finally { console.error = originalError; }
  assert.ok(state.saveError.value);
  assert.equal(state.selectedId.value, 'one');
  fail = false;
  await state.saveReview({accomplished: true, reward: 1000});
  assert.equal(posted.url, '/challengeContribute/game/a/team/review');
  assert.equal(posted.body.authToken, 'token');
  assert.equal(stored.review.accomplished, true);
  assert.equal(selectedContribution.review.accomplished, true);
  assert.equal(state.selectedId.value, null);
  team.uuid = 'other';
  assert.equal(state.teamContributions.value[0].contribution._id, 'two');
});

test('Empfang lädt und aktualisiert Beiträge aller Challenges und meldet Fehler', async () => {
  const challenges = [{_id: 'a'}, {_id: 'b'}];
  const store = {gameId: 'game/1', challenges};
  let fail = false;
  let picturesLoaded = 0;
  class Contribution { constructor(item) { Object.assign(this, item); } }
  const state = component('ReceptionChallengesRoot.vue', {
    ChallengesList: {}, ChallengeHandler: {}, CallActiveWarningBanner: {}, useChallengesStore: () => store,
    ChallengeContribution: Contribution, usePicBucketStore: () => ({fetchPictures: async () => { picturesLoaded++; }}),
    fetchContributions: async gameId => {
      assert.equal(gameId, 'game/1');
      if (fail) throw new Error('offline');
      return [{_id: 'one', challengeId: 'a'}, {_id: 'two', challengeId: 'b'}].map(item => new Contribution(item));
    },
    onMounted() {}, ref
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

test('Empfang lädt Contributions vor dem Anzeigen des Dashboards', () => {
  const root = readFileSync(path.join(__dirname, '../../../webapp-v4/apps/reception/components/ReceptionRoot.vue'), 'utf8');

  assert.match(root, /await challengesStore\.fetchData\(gameId\);\s*await loadContributions\(\);/);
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
  assert.match(editorSource, /<Button[^>]*label="Speichern"[^>]*:disabled="saving \|\| !commentValid"[^>]*@click="save"/);
  assert.match(editorSource, /<Button[^>]*label="Abbrechen"[^>]*@click="\$emit\('close'\)"/);
  assert.doesNotMatch(editorSource, /overflow-y:\s*auto/);
  const state = component('ChallengeHandler.vue', {
    useChallengesStore: () => ({currentChallenge: {contributions: []}}),
    useTeamsStore: () => ({}), computed, ref, watch, ContributionEditor: {}, ChallengeOverview: {}, ContributionCard: {}
  });
  state.selectedId.value = 'one';
  state.closeContribution();
  assert.equal(state.selectedId.value, null);
  const editor = component('ContributionEditor.vue', {
    usePicBucketStore: () => ({pictures: [{_id: 'pic', url: '/pic'}]}), ref, computed, Slider: {}, Textarea: {}, PicturePreview: {}
  }, {contribution: {}, challenge: {}, teamName: 'Team'});
  assert.equal(editor.pictureFor('pic').url, '/pic');
  assert.equal(editor.formatDate(null), '–');
});

test('Bewertung prüft Nachweise und begründet abgelehnte Beiträge', () => {
  const events = [];
  const state = component('ContributionEditor.vue', {
    usePicBucketStore: () => ({pictures: [{_id: 'photo', contentType: 'image/jpeg'}, {_id: 'video', contentType: 'video/mp4'}]}),
    ref, computed, Slider: {}, Textarea: {}, PicturePreview: {}
  }, {teamName: 'Team', challenge: {proof: {picture: true, video: true, text: true}, reward: {min: 1000, max: 5000}},
    contribution: {contributions: [{picBucketId: 'photo'}, {text: 'Antwort'}]}}, (...args) => events.push(args));
  assert.equal(state.reward.value, 5000);
  assert.deepEqual(state.proofStatus.value.map(item => item.fulfilled), [true, false, true]);
  state.save();
  assert.match(state.validationError.value, /auswählen/);
  state.accomplished.value = false;
  assert.equal(state.commentPlaceholder.value, 'Begründe, weshalb die Challenge nicht erfüllt ist');
  state.comment.value = 'zu kurz';
  assert.equal(state.commentValid.value, false);
  state.save();
  assert.match(state.validationError.value, /20 Zeichen/);
  assert.equal(events.length, 0);
  state.comment.value = 'Eine ausreichende Begründung';
  assert.equal(state.commentValid.value, true);
  state.save();
  assert.deepEqual(events[0], ['save', {accomplished: false, comment: 'Eine ausreichende Begründung', reward: 0}]);
  state.accomplished.value = true;
  state.comment.value = '';
  assert.equal(state.commentValid.value, true);
  state.reward.value = 3000;
  assert.equal(state.commentPlaceholder.value, 'Begründe, weshalb nicht der Maximalbetrag bezahlt wird');
  assert.equal(state.commentValid.value, false);
  state.comment.value = '   1234567890123456789   ';
  assert.equal(state.commentValid.value, false);
  state.save();
  assert.equal(events.length, 1);
  state.comment.value = '12345678901234567890';
  assert.equal(state.commentValid.value, true);
  state.save();
  assert.deepEqual(events[1], ['save', {accomplished: true, comment: '12345678901234567890', reward: 3000}]);
  state.reward.value = 5000;
  state.comment.value = '';
  assert.equal(state.commentValid.value, true);
  assert.equal(state.commentPlaceholder.value, '');
});

test('Abgelehnte Beiträge können erneut, bestätigte nicht erneut bewertet werden', () => {
  const source = readFileSync(path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges/ContributionEditor.vue'), 'utf8');
  assert.match(source, /<section v-if="canReview" class="review-form">/);
  assert.match(source, /<Button v-if="!canReview"[^>]*label="Zurück"[^>]*@click="\$emit\('close'\)"/);
  const events = [];
  const props = reactive({teamName: 'Team', challenge: {}, contribution: {review: {accomplished: false, comment: 'Nicht ausreichend belegt, bitte ergänzen'}}});
  const state = component('ContributionEditor.vue', {
    usePicBucketStore: () => ({pictures: []}), ref, computed, Slider: {}, Textarea: {}, PicturePreview: {}
  }, props, (...args) => events.push(args));
  assert.equal(state.canReview.value, true);
  assert.equal(state.accomplished.value, null);
  assert.equal(state.comment.value, '');
  state.accomplished.value = true;
  state.save();
  assert.deepEqual(events, [['save', {accomplished: true, comment: '', reward: 0}]]);
  props.contribution.review = {accomplished: true};
  assert.equal(state.canReview.value, false);
  state.save();
  assert.equal(events.length, 1);
});

test('Editor weist auf eine vorgängige Ablehnung hin', () => {
  const source = readFileSync(path.join(__dirname, '../../../webapp-v4/apps/reception/components/challenges/ContributionEditor.vue'), 'utf8');
  assert.match(source, /<Message v-if="contribution\.previouslyRejected" severity="info">/);
  assert.match(source, /Dieser Beitrag wurde vorgängig abgelehnt, bitte neu beurteilen/);
  component('ContributionEditor.vue', {
    usePicBucketStore: () => ({pictures: []}), ref, computed, Slider: {}, Textarea: {}, PicturePreview: {}, Message: {}
  }, {teamName: 'Team', challenge: {}, contribution: {previouslyRejected: true, contributions: []}});
});

test('Bewertung wird gespeichert und bei Fehler bleibt der Editor geöffnet', async () => {
  const contribution = {_id: 'one', challengeId: 'challenge', teamId: 'team', review: null};
  let fail = true;
  const state = component('ChallengeHandler.vue', {
    useChallengesStore: () => ({gameId: 'game', currentChallenge: {contributions: [contribution]}}),
    useTeamsStore: () => ({}), computed, ref, watch, ContributionEditor: {}, ChallengeOverview: {}, ContributionCard: {},
    getAuthToken: async () => 'token', axios: {post: async (url, body) => {
      assert.equal(url, '/challengeContribute/game/challenge/team/review');
      assert.equal(body.authToken, 'token');
      if (fail) throw new Error('offline');
      return {data: {...contribution, review: {accomplished: true}}};
    }}
  });
  state.selectedId.value = 'one';
  const originalError = console.error;
  console.error = () => {};
  try { await state.saveReview({accomplished: true, reward: 1000, comment: ''}); } finally { console.error = originalError; }
  assert.equal(state.selectedId.value, 'one');
  assert.ok(state.saveError.value);
  fail = false;
  await state.saveReview({accomplished: true, reward: 1000, comment: ''});
  assert.equal(state.selectedId.value, null);
  assert.equal(contribution.review.accomplished, true);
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