const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = readFileSync(path.join(__dirname, '../../../webapp-v4/lib/adapters/challengeContributions.js'), 'utf8');
const code = source.replace(/^import .*;?$/gm, '').replace('export {loadContributions};', '');
const axios = {get: async () => ({data: []})};
class ChallengeContribution {
  constructor(item) {
    Object.assign(this, item);
  }
}
const loadContributions = new Function('axios', 'ChallengeContribution', `${code}\nreturn loadContributions;`)(axios, ChallengeContribution);

test('loadContributions loads and maps all game contributions', async () => {
  let requestedUrl;
  axios.get = async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', challengeId: 'challenge-1'}]};
  };

  const contributions = await loadContributions('game/1');

  assert.equal(requestedUrl, '/challengeContribute/game%2F1');
  assert.ok(contributions[0] instanceof ChallengeContribution);
  assert.equal(contributions[0].challengeId, 'challenge-1');
});

test('loadContributions filters to a challenge and team for Check-In', async () => {
  let requestedUrl;
  axios.get = async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', teamId: 'team/1', contributions: [{text: 'Text'}]}]};
  };

  const contributions = await loadContributions('game/1', {challengeId: 'challenge/1', teamId: 'team/1'});

  assert.equal(requestedUrl, '/challengeContribute/game%2F1/challenge%2F1/team%2F1');
  assert.equal(contributions[0].contributions[0].text, 'Text');
});

test('loadContributions filters to a team across all challenges', async () => {
  let requestedUrl;
  axios.get = async url => {
    requestedUrl = url;
    return {data: [{_id: 'one', teamId: 'team/1', challengeId: 'challenge-1'}]};
  };

  const contributions = await loadContributions('game/1', {teamId: 'team/1'});

  assert.equal(requestedUrl, '/challengeContribute/game%2F1/team/team%2F1');
  assert.equal(contributions[0].challengeId, 'challenge-1');
});