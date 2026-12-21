const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const model = require('../../../common/models/challengeContributionModel');
const collection = mongoose.model('ChallengeContribution').collection;

test('review update uses an atomic pipeline scoped to an existing contribution', async () => {
  const original = collection.findOneAndUpdate;
  let call;
  collection.findOneAndUpdate = async (...args) => { call = args; return null; };
  try {
    assert.equal(await model.addReview('game', 'challenge', 'team', {accomplished: true, reward: 1000, comment: '$text'}), null);
    assert.deepEqual(call[0], {gameId: 'game', challengeId: 'challenge', teamId: 'team', 'contributions.0': {$exists: true}, 'review.0': {$exists: false}});
    const concat = call[1][0].$set.review.$concatArrays;
    assert.deepEqual(concat[0], {$ifNull: ['$review', []]});
    assert.equal(concat[1][0].$literal.comment, '$text');
    assert.ok(concat[1][0].$literal.timestamp instanceof Date);
    assert.ok(concat[1][0].$literal._id instanceof mongoose.Types.ObjectId);
  } finally {
    collection.findOneAndUpdate = original;
  }
});