const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

const handlers = {get: {}, post: {}};
const router = {
  get: (route, handler) => handlers.get[route] = handler,
  post: (route, handler) => handlers.post[route] = handler
};
const contributions = [];
const addedContributions = [];
const contributionQueries = [];
const verifiedGames = [];
const challengeContribution = {
  addContribution: async (gameId, challengeId, teamId, options) => {
    const args = [gameId, challengeId, teamId, options];
    addedContributions.push(args);
    let challenge = contributions.find(entry => entry.gameId === gameId && entry.challengeId === challengeId && entry.teamId === teamId);
    if (!challenge) {
      challenge = {_id: `challenge-${contributions.length + 1}`, gameId, challengeId, teamId, contributions: [], createdAt: new Date(), updatedAt: new Date()};
      contributions.push(challenge);
    }
    challenge.contributions.push({_id: `${addedContributions.length}`, text: options.text, picBucketId: options.picBucketId, timestamp: new Date()});
    return challenge;
  },
  getContributions: async (...args) => {
    contributionQueries.push(args);
    return contributions;
  }
};
const verifiedPlayers = [];
const accessor = {
  verifyPlayer: async (...args) => verifiedPlayers.push(args),
  verifyPlayerOfGame: async (...args) => verifiedGames.push(args)
};
const route = SandboxedModule.require(path.join(__dirname, '../../../main/routes/challengeContribute'), {
  requires: {
    express: {Router: () => router},
    '../../common/models/challengeContributionModel': challengeContribution,
    '../../common/models/challengeModel': {},
    '../../common/lib/logger': {getLogger: () => ({error: () => {}})},
    '../lib/accessor': accessor,
    '../lib/accounting/teamAccount': {receiveFromBank: async () => {}},
    '../../common/models/accounting/teamAccountTransactionTypes': {TEAM_TRANSACTION_CHALLENGE: 40},
    '../lib/ferroSocket': {get: () => ({emitToAdmins: () => {}, emitToTeam: () => {}})},
    '../lib/gameLog': {addEntry: async () => {}},
    '../lib/gameCache': {getGameData: async () => ({teams: new Map()})},
    lodash: require('lodash')
  }
});

route.init({use: () => {}});

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    }
  };
}

test('challenge contributions can be posted repeatedly and fetched with timestamps', async () => {
  const gameId = 'game-1';
  const challengeId = 'challenge-1';
  const teamId = 'team-1';
  const session = {authToken: 'token-1', passport: {user: 'player@example.com'}};

  for (const text of ['Erster Text', 'Zweiter Text']) {
    const response = makeResponse();
    await handlers.post['/:gameId']({
      params: {gameId},
      session,
      body: {authToken: 'token-1', challengeId, teamId, text}
    }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.contributions.at(-1).text, text);
    assert.ok(response.body.contributions.at(-1).timestamp);
  }

  const response = makeResponse();
  await handlers.get['/:gameId/:challengeId/:teamId']({
    params: {gameId, challengeId, teamId},
    session
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.flatMap(challenge => challenge.contributions.map(contribution => contribution.text)), ['Erster Text', 'Zweiter Text']);
  assert.ok(response.body.every(challenge => challenge.contributions.every(contribution => contribution.timestamp)));
  assert.deepEqual(addedContributions.map(([addedGameId, addedChallengeId, addedTeamId, options]) => [addedGameId, addedChallengeId, addedTeamId, options.text]), [
    [gameId, challengeId, teamId, 'Erster Text'],
    [gameId, challengeId, teamId, 'Zweiter Text']
  ]);
  assert.deepEqual(verifiedPlayers, [
    ['player@example.com', gameId, teamId],
    ['player@example.com', gameId, teamId],
    ['player@example.com', gameId, teamId]
  ]);
});

test('all-team contribution loads use game-wide authorization and do not filter by team', async () => {
  const gameId = 'game-2';
  const session = {passport: {user: 'player@example.com'}};

  const allGamesResponse = makeResponse();
  await handlers.get['/:gameId']({params: {gameId}, session}, allGamesResponse);
  assert.equal(allGamesResponse.statusCode, 200);
  assert.deepEqual(verifiedGames[0], ['player@example.com', gameId]);
  assert.deepEqual(contributionQueries.at(-1), [gameId, null, null]);

  const challengeResponse = makeResponse();
  await handlers.get['/:gameId/:challengeId']({params: {gameId, challengeId: 'challenge-2'}, session}, challengeResponse);
  assert.equal(challengeResponse.statusCode, 200);
  assert.deepEqual(verifiedGames[1], ['player@example.com', gameId]);
  assert.deepEqual(contributionQueries.at(-1), [gameId, 'challenge-2', null]);
});

test('team-wide contribution loads authorize the team and do not filter by challenge', async () => {
  const gameId = 'game-3';
  const teamId = 'team-3';
  const session = {passport: {user: 'player@example.com'}};
  const response = makeResponse();

  await handlers.get['/:gameId/team/:teamId']({params: {gameId, teamId}, session}, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(verifiedPlayers.at(-1), ['player@example.com', gameId, teamId]);
  assert.deepEqual(contributionQueries.at(-1), [gameId, null, teamId]);
});