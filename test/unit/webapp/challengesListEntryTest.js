const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const {parse, compileScript, compileTemplate} = require('@vue/compiler-sfc');
const {computed} = require('vue');
const path = require('node:path');

test('Challenge-Liste zählt offene und erfüllte Beiträge für die Auswertung', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/common/components/challenges/challengesListEntry.vue');
  const {descriptor, errors} = parse(readFileSync(filename, 'utf8'), {filename});
  assert.deepEqual(errors, []);
  const script = compileScript(descriptor, {id: 'challenges-list-entry'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'challenges-list-entry',
    compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);

  const createState = challenge => {
    const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
    const component = new Function('computed', 'formatGameTime', 'challengeSchema', 'useChallengesStore', code)(
      computed,
      () => '',
      {safeParse: () => ({success: true})},
      () => ({isChallengeUnsaved: () => false})
    );
    return component.setup({challenge, evaluationMode: true}, {expose() {}, emit() {}});
  };

  const contributions = [
    {reviewRequired: () => true, review: null},
    {reviewRequired: () => false, review: [{accomplished: true}]},
    {reviewRequired: () => false, review: [{accomplished: false}]},
    {reviewRequired: () => false, review: [{accomplished: true}, {accomplished: false}]}
  ];
  const state = createState({contributions});

  assert.equal(state.contributionCount.value, 4);
  assert.equal(state.pendingReviewCount.value, 1);
  assert.equal(state.fulfilledContributionCount.value, 1);
  assert.equal(state.contributionSummary.value, '4 Beiträge, 1 erfüllt');
});

test('Challenge-Auswertung zeigt "Keine Beiträge" ab dem Challenge-Start, aber nicht davor', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/common/components/challenges/challengesListEntry.vue');
  const {descriptor} = parse(readFileSync(filename, 'utf8'), {filename});
  const script = compileScript(descriptor, {id: 'challenges-list-entry'});
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const createState = schedule => {
    const component = new Function('computed', 'formatGameTime', 'challengeSchema', 'useChallengesStore', code)(
      computed,
      () => '',
      {safeParse: () => ({success: true})},
      () => ({isChallengeUnsaved: () => false})
    );
    return component.setup({challenge: {schedule, contributions: []}, evaluationMode: true}, {expose() {}, emit() {}});
  };
  const now = Date.now();
  const active = createState({start: new Date(now - 60_000), end: new Date(now + 60_000)});
  const expired = createState({start: new Date(now - 120_000), end: new Date(now - 60_000)});
  const future = createState({start: new Date(now + 60_000), end: new Date(now + 120_000)});

  assert.equal(active.contributionSummary.value, 'Keine Beiträge');
  assert.equal(expired.contributionSummary.value, 'Keine Beiträge');
  assert.equal(future.contributionSummary.value, '');
});

test('Challenge-Auswertung verwendet bei einem Beitrag den Singular', () => {
  const filename = path.join(__dirname, '../../../webapp-v4/common/components/challenges/challengesListEntry.vue');
  const {descriptor} = parse(readFileSync(filename, 'utf8'), {filename});
  const script = compileScript(descriptor, {id: 'challenges-list-entry'});
  const code = script.content.replace(/^import .*;?$/gm, '').replace('export default', 'return');
  const component = new Function('computed', 'formatGameTime', 'challengeSchema', 'useChallengesStore', code)(
    computed,
    () => '',
    {safeParse: () => ({success: true})},
    () => ({isChallengeUnsaved: () => false})
  );
  const state = component.setup({
    challenge: {contributions: [{reviewRequired: () => false, review: [{accomplished: true}]}]},
    evaluationMode: true
  }, {expose() {}, emit() {}});

  assert.equal(state.contributionSummary.value, '1 Beitrag, 1 erfüllt');
});