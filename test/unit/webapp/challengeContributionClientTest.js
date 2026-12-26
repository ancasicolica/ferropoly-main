const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const filename = path.join(__dirname, '../../../webapp-v4/common/lib/ChallengeContribution.js');
const source = readFileSync(filename, 'utf8');
const code = source.replace(/^import .*;?$/gm, '').replace('export {ChallengeContribution};', '');
const ChallengeContribution = new Function('get', `${code}\nreturn ChallengeContribution;`)(require('lodash/get'));

test('ChallengeContribution maps a single review object', () => {
  const review = {accomplished: true, reward: 1000};
  const contribution = new ChallengeContribution({contributions: [{text: 'Text'}], review});

  assert.deepEqual(contribution.review, review);
  assert.notEqual(contribution.review, review);
  assert.equal(contribution.reviewRequired(), false);
});

test('ChallengeContribution requires a review again after a rejection is cleared', () => {
  const pendingContribution = new ChallengeContribution({contributions: [{text: 'Zusätzlicher Beweis'}]});
  const rejectedContribution = new ChallengeContribution({contributions: [{text: 'Beweis'}], review: {accomplished: false}});

  assert.equal(rejectedContribution.reviewRequired(), false);
  assert.equal(pendingContribution.reviewRequired(), true);
});

test('ChallengeContribution preserves whether a previous review was rejected', () => {
  const previouslyRejected = new ChallengeContribution({previouslyRejected: true});
  const notPreviouslyRejected = new ChallengeContribution();

  assert.equal(previouslyRejected.previouslyRejected, true);
  assert.equal(notPreviouslyRejected.previouslyRejected, false);
});