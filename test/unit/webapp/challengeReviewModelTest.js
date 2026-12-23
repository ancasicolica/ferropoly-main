const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const model = require('../../../common/models/challengeContributionModel');
const collection = mongoose.model('ChallengeContribution').collection;

test('review update atomically assigns one review to an existing contribution', async () => {
  const original = collection.findOneAndUpdate;
  let call;
  collection.findOneAndUpdate = async (...args) => { call = args; return null; };
  try {
    assert.equal(await model.addReview('game', 'challenge', 'team', {accomplished: true, reward: 1000, comment: '$text'}), null);
    assert.deepEqual(call[0], {gameId: 'game', challengeId: 'challenge', teamId: 'team', 'contributions.0': {$exists: true}, $or: [{review: null}, {'review.accomplished': false}]});
    assert.equal(Array.isArray(call[1]), false);
    assert.equal(call[1].$set.review.accomplished, true);
    assert.equal(call[1].$set.review.reward, 1000);
    assert.equal(call[1].$set.review.comment, '$text');
    assert.equal(call[1].$set.previouslyRejected, false);
    assert.ok(call[1].$set.review.timestamp instanceof Date);
    assert.ok(call[1].$set.review._id instanceof mongoose.Types.ObjectId);
  } finally {
    collection.findOneAndUpdate = original;
  }
});

test('adding a contribution resets a rejected review but preserves an accepted review', async () => {
  const ChallengeContribution = mongoose.model('ChallengeContribution');
  const originalFindOne = ChallengeContribution.findOne;
  try {
    for (const [accomplished, expectedReview, previouslyRejected] of [
      [false, null, true],
      [true, {accomplished: true}, false]
    ]) {
      const contribution = {
        contributions: [],
        review: {accomplished},
        previouslyRejected: false,
        async save() { return this; }
      };
      ChallengeContribution.findOne = async () => contribution;

      const saved = await model.addContribution('game', 'challenge', 'team', {text: 'Zusätzlicher Beweis'});

      assert.equal(saved, contribution);
      assert.deepEqual(contribution.contributions, [{text: 'Zusätzlicher Beweis'}]);
      assert.deepEqual(contribution.review, expectedReview);
      assert.equal(contribution.previouslyRejected, previouslyRejected);
    }
  } finally {
    ChallengeContribution.findOne = originalFindOne;
  }
});