import axios from 'axios';
import {ChallengeContribution} from '../../common/lib/ChallengeContribution';

async function loadContributions(gameId, {challengeId = null, teamId = null} = {}) {
  if (!gameId) {
    return [];
  }
  if (teamId && !challengeId) {
    throw new Error('challengeId is required when filtering contributions by team');
  }

  const url = [`/challengeContribute/${encodeURIComponent(gameId)}`];
  if (challengeId) {
    url.push(encodeURIComponent(challengeId));
  }
  if (teamId) {
    url.push(encodeURIComponent(teamId));
  }

  const response = await axios.get(url.join('/'));
  return response.data.map(item => new ChallengeContribution(item));
}

export {loadContributions};
