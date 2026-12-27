const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const path = require('node:path');

/** Loads challengeHandler with isolated dependencies for scheduler/socket assertions. */
function loadChallengeHandler(dependencies) {
  const filename = path.join(__dirname, '../../main/lib/accounting/challengeHandler.js');
  const source = readFileSync(filename, 'utf8');
  const module = {exports: {}};
  const dependencyMap = {
    '../../../common/lib/logger': {getLogger: () => ({info() {}, debug() {}, warn() {}, error() {}})},
    '../ferroSocket': {get: () => dependencies.socket},
    '../../../common/models/challengeModel': dependencies.challengeModel,
    '../gameLog': dependencies.gameLog || {addEntry: async () => {}, CAT_GENERAL: 'general'},
    '../../../common/lib/schedulerEventTypes': {
      CHALLENGE_START: 'challenge-start',
      CHALLENGE_HALF_TIME: 'challenge-half-time',
      CHALLENGE_END: 'challenge-end'
    }
  };
  const localRequire = request => dependencyMap[request];
  new Function('require', 'module', 'exports', source)(localRequire, module, module.exports);
  return module.exports;
}

test('half-time and end scheduler events emit resolved challenge objects', async () => {
  const listeners = new Map();
  const emitted = [];
  const challenge = {_id: 'challenge-1', title: 'Challenge'};
  const handler = loadChallengeHandler({
    socket: {emitToGame: (gameId, event, payload) => emitted.push({gameId, event, payload})},
    challengeModel: {getChallenge: async (gameId, challengeId) => {
      assert.equal(gameId, 'game-1');
      assert.equal(challengeId, challenge._id);
      return challenge;
    }}
  });
  handler.init({on: (event, listener) => listeners.set(event, listener)});

  for (const type of ['challenge-half-time', 'challenge-end']) {
    await new Promise((resolve, reject) => listeners.get(type)({
      gameId: 'game-1',
      reference: challenge._id,
      callback: error => error ? reject(error) : resolve()
    }));
  }

  assert.deepEqual(emitted.map(item => item.payload), [
    {type: 'challenge-half-time', challenge},
    {type: 'challenge-end', challenge}
  ]);
  assert.equal(emitted.some(item => item.payload.challenge instanceof Promise), false);
});

test('challenge start stores one game log entry and keeps the challenge socket event', async () => {
  const listeners = new Map();
  const challengeEvents = [];
  const liveGameLogMessages = [];
  const savedEntries = [];
  const challenge = {_id: 'challenge-1', title: 'Challenge'};
  const handler = loadChallengeHandler({
    socket: {
      emitToGame: (gameId, event, payload) => challengeEvents.push({gameId, event, payload}),
      emitGameLogMessageToGame: (gameId, message) => liveGameLogMessages.push({gameId, message})
    },
    challengeModel: {getChallenge: async () => challenge},
    gameLog: {
      addEntry: async entry => savedEntries.push(entry),
      CAT_GENERAL: 'general'
    }
  });
  handler.init({on: (event, listener) => listeners.set(event, listener)});

  await new Promise((resolve, reject) => listeners.get('challenge-start')({
    gameId: 'game-1',
    reference: challenge._id,
    callback: error => error ? reject(error) : resolve()
  }));

  assert.deepEqual(challengeEvents, [{
    gameId: 'game-1',
    event: 'challenges',
    payload: {type: 'challenge-start', challenge}
  }]);
  assert.equal(savedEntries.length, 1);
  assert.equal(savedEntries[0].title, 'Die Challenge "Challenge" ist aktiv.');
  assert.equal(savedEntries[0].category, 'general');
  assert.deepEqual(liveGameLogMessages, []);
});