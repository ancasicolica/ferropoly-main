const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

const handlers = {};
const calls = [];
let challenges = [];
let lookupError;
let accessError;
let uploadError;
let contributionError;
SandboxedModule.require(path.join(__dirname, '../../../main/routes/picBucketRoute'), {
  requires: {
    express: {Router: () => ({post: (route, handler) => handlers[route] = handler, get: () => {}})},
    lodash: require('lodash'),
    '../lib/accessor': {verifyPlayer: async () => { if (accessError) throw accessError; }},
    '../lib/picBucket': () => ({announceUpload: async (...args) => {
      calls.push(['upload', ...args]);
      if (uploadError) throw uploadError;
      return {id: 'media-id'};
    }}),
    '../settings': {picBucket: {}},
    '../../common/lib/logger': {getLogger: () => ({info: () => {}, error: () => {}})},
    '../../common/models/challengeModel': {getChallenge: async (gameId, challengeId) => {
      calls.push(['lookup', gameId, challengeId]);
      if (lookupError) throw lookupError;
      return challenges.find(c => c.gameId === gameId && c._id === challengeId);
    }},
    '../../common/models/challengeContributionModel': {addContribution: async (...args) => {
      calls.push(['contribution', ...args]);
      if (contributionError) throw contributionError;
    }},
    '../lib/ferroSocket': {get: () => ({emitToAdmins: () => {}})}
  }
});

function request(body, session = {authToken: 'token', passport: {user: 'player'}}) {
  return new Promise(resolve => {
    const res = {statusCode: 200, status(code) { this.statusCode = code; return this; },
      send(data) { resolve({status: this.statusCode, data}); return this; }};
    handlers['/announce/:gameId/:teamId']({params: {gameId: 'game', teamId: 'team'}, session,
      body: {authToken: 'token', ...body}}, res);
  });
}

test.beforeEach(() => {
  calls.length = 0;
  challenges = [];
  lookupError = accessError = uploadError = contributionError = undefined;
});

test('Challenge media requires the matching proof flag', async () => {
  for (const [proof, contentType, allowed] of [
    [{picture: true}, 'image/jpeg', true], [{picture: true}, 'video/mp4', false],
    [{video: true}, 'image/jpeg', false], [{video: true}, 'video/mp4', true],
    [{video: true}, 'video/quicktime', true], [{video: true}, 'video/webm', true],
    [{picture: true, video: true}, 'image/jpeg', true], [{}, 'image/jpeg', false],
    [{picture: 'true', video: 1}, 'video/mp4', false]
  ]) {
    calls.length = 0;
    challenges = [{_id: 'challenge', gameId: 'game', proof}];
    const result = await request({challengeId: 'challenge', contentType});
    assert.equal(result.status, allowed ? 200 : 400, JSON.stringify({proof, contentType}));
    assert.equal(calls.filter(c => c[0] === 'upload').length, allowed ? 1 : 0);
    assert.equal(calls.filter(c => c[0] === 'contribution').length, allowed ? 1 : 0);
  }
});

test('rejects missing, foreign, and operator-injected challenges before creating uploads', async () => {
  challenges = [{_id: 'challenge', gameId: 'other', proof: {picture: true}}];
  for (const challengeId of ['challenge', 'missing', {$ne: null}, ['challenge']]) {
    calls.length = 0;
    const result = await request({challengeId});
    assert.ok([400, 404].includes(result.status));
    assert.equal(calls.some(c => c[0] === 'upload' || c[0] === 'contribution'), false);
    if (typeof challengeId !== 'string') assert.equal(calls.length, 0);
  }
});

test('ordinary image uploads remain unchanged and unsupported types are rejected', async () => {
  assert.equal((await request({propertyId: 'property'})).status, 200);
  assert.equal(calls.some(c => c[0] === 'lookup' || c[0] === 'contribution'), false);
  for (const contentType of ['video/mp4', 'image/png', {}, 'image/jpeg; charset=utf-8']) {
    calls.length = 0;
    assert.equal((await request({contentType})).status, 400);
    assert.equal(calls.length, 0);
  }
});

test('authentication, access and backend errors do not create an upload or contribution prematurely', async () => {
  challenges = [{_id: 'challenge', gameId: 'game', proof: {picture: true}}];
  assert.equal((await request({challengeId: 'challenge', authToken: 'wrong'})).status, 401);
  assert.equal(calls.length, 0);
  accessError = new Error('denied');
  assert.equal((await request({challengeId: 'challenge'})).status, 401);
  assert.equal(calls.length, 0);
  accessError = undefined;
  lookupError = new Error('database');
  assert.equal((await request({challengeId: 'challenge'})).status, 500);
  assert.equal(calls.some(c => c[0] === 'upload'), false);
  lookupError = undefined;
  calls.length = 0;
  uploadError = new Error('storage');
  assert.equal((await request({challengeId: 'challenge'})).status, 500);
  assert.equal(calls.some(c => c[0] === 'contribution'), false);
  uploadError = undefined;
  contributionError = new Error('database');
  assert.equal((await request({challengeId: 'challenge'})).status, 500);
});