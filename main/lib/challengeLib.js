/**
 * This is the core for challenges, a top layer for different actions and tables concerning the
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 13.12.2026
 **/

const challengeModel             = require('../../common/models/challengeModel');
const challengeContributionModel = require('../../common/models/challengeContributionModel');
const picBucketModel             = require('../../common/models/picBucketModel');
const _                          = require('lodash');

async function getChallengeData(gameId, challengeId) {
  const retVal    = {
    challenge: undefined,
    teams:     {}
  };
  const challenge = await challengeModel.getChallenge(gameId, challengeId);
  if (!challenge) {
    throw new Error(`Challenge ${challengeId} for ${gameId} not found`);
  }
  retVal.challenge = challenge;

  if (_.get(challenge, 'proof.text', false)) {
    const contributions = challengeContributionModel.getContributions(gameId, challengeId);
    contributions.forEach(c => {
      if (!retVal.teams[c.teamId]) {
        retVal.teams[c.teamId] = {
          contributions: []
        };
      }
      retVal.teams[c.teamId].contributions.push(c);
    })
  }

  if (_.get(challenge, 'proof.picture', false)) {
    const pics = picBucketModel.findPicByChallengeId(gameId, challengeId);
    pics.forEach(p => {
      if (!retVal.teams[p.teamId]) {
        retVal.teams[p.teamId] = {
          pics: []
        };
      }
      if (!retVal.teams[p.teamId].pics) {
        retVal.teams[p.teamId].pics = [];
      }
      retVal.teams[c.teamId].pics.push(c);
    })
  }




  return retVal;
}
