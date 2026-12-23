/**
 * Adapter for loading challenge contributions in the ferropoly-main webapp.
 */
import axios from 'axios';
import {ChallengeContribution} from '../../common/lib/ChallengeContribution';

/**
 * Loads contributions for a game, optionally filtered by challenge and team.
 * A team filter without a challenge filter loads contributions across all challenges.
 * Returns an empty array when no game ID is provided.
 * @param {string} gameId The ID of the game whose contributions are loaded.
 * @param {{challengeId?: string|null, teamId?: string|null}} [filters] Optional challenge and team filters.
 * @returns {Promise<ChallengeContribution[]>} The matching contributions as model instances.
 */
async function loadContributions(gameId, {challengeId = null, teamId = null} = {}) {
  if (!gameId) {
    return [];
  }

  const url = [`/challengeContribute/${encodeURIComponent(gameId)}`];
  if (challengeId) {
    url.push(encodeURIComponent(challengeId));
  } else if (teamId) {
    url.push('team');
  }
  if (teamId) {
    url.push(encodeURIComponent(teamId));
  }

  const response = await axios.get(url.join('/'));
  return response.data.map(item => new ChallengeContribution(item));
}

export {loadContributions};
