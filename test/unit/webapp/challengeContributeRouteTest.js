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
const challengeContribution = {
  addContribution: async (...args) => {
    addedContributions.push(args);
    const contribution = {_id: `${addedContributions.length}`, gameId: args[0], challengeId: args[1], teamId: args[2], text: args[3], createdAt: new Date()};
    contributions.push(contribution);
    return contribution;
  },
  getContributions: async () => contributions
};
const verifiedPlayers = [];
const accessor = {
  verifyPlayer: async (...args) => verifiedPlayers.push(args)
};
const route = SandboxedModule.require(path.join(__dirname, '../../../main/routes/challengeContribute'), {
  requires: {
    express: {Router: () => router},
    '../../common/models/challengeContributionModel': challengeContribution,
    '../../common/lib/logger': {getLogger: () => ({error: () => {}})},
    '../lib/accessor': accessor,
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
    assert.equal(response.body.text, text);
    assert.ok(response.body.createdAt);
  }

  const response = makeResponse();
  await handlers.get['/:gameId/:challengeId/:teamId']({
    params: {gameId, challengeId, teamId},
    session
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.map(contribution => contribution.text), ['Erster Text', 'Zweiter Text']);
  assert.ok(response.body.every(contribution => contribution.createdAt));
  assert.deepEqual(addedContributions, [
    [gameId, challengeId, teamId, 'Erster Text'],
    [gameId, challengeId, teamId, 'Zweiter Text']
  ]);
  assert.deepEqual(verifiedPlayers, [
    ['player@example.com', gameId, teamId],
    ['player@example.com', gameId, teamId],
    ['player@example.com', gameId, teamId]
  ]);
});