const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const model = require('../../../common/models/challengeContributionModel');

test('contribution model can find all contributions for a team across challenges', async () => {
  const ChallengeContribution = mongoose.model('ChallengeContribution');
  const originalFind = ChallengeContribution.find;
  let filter;
  ChallengeContribution.find = query => {
    filter = query;
    return Promise.resolve([]);
  };

  try {
    assert.deepEqual(await model.getContributions('game-1', null, 'team-1'), []);
    assert.deepEqual(filter, {gameId: 'game-1', teamId: 'team-1'});
  } finally {
    ChallengeContribution.find = originalFind;
  }
});