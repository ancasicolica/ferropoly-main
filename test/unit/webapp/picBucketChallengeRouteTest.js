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
let adminRights = true;
const picBucket = {
  announceUpload: async (...args) => {
    calls.push(['upload', ...args]);
    if (uploadError) throw uploadError;
    return {id: 'media-id'};
  },
  confirmUpload: async id => ({toObject: () => ({_id: id, exif: {position: {lat: 46, lng: 7}}})}),
  list: async (...args) => {
    calls.push(['list', ...args]);
    return [{_id: 'picture', ...(args[1].includeExif ? {exif: {position: {lat: 46, lng: 7}}} : {})}];
  }
};
SandboxedModule.require(path.join(__dirname, '../../../main/routes/picBucketRoute'), {
  requires: {
    express: {Router: () => ({
      post: (route, handler) => handlers[route] = handler,
      get: (route, handler) => handlers[`GET ${route}`] = handler
    })},
    lodash: require('lodash'),
    '../lib/accessor': {
      admin: 2,
      verify: async user => ({hasAdminRights: user === 'admin' && adminRights}),
      verifyPlayer: async () => { if (accessError) throw accessError; }
    },
    '../lib/picBucket': () => picBucket,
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
  return invoke(handlers['/announce/:gameId/:teamId'], {
    params: {gameId: 'game', teamId: 'team'},
    session,
    body: {authToken: 'token', ...body}
  });
}

function invoke(handler, request) {
  return new Promise(resolve => {
    const res = {statusCode: 200, status(code) { this.statusCode = code; return this; },
      send(data) { resolve({status: this.statusCode, data}); return this; }};
    handler(request, res);
  });
}

test.beforeEach(() => {
  calls.length = 0;
  challenges = [];
  lookupError = accessError = uploadError = contributionError = undefined;
  adminRights = true;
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
  const exif = {captureDate: '2026-12-26T08:00:00.000Z', position: {lat: 46, lng: 7}};
  assert.equal((await request({propertyId: 'property', exif})).status, 200);
  assert.deepEqual(calls.find(call => call[0] === 'upload')[3].exif, exif);
  assert.equal(calls.some(c => c[0] === 'lookup' || c[0] === 'contribution'), false);
  for (const contentType of ['video/mp4', 'image/png', {}, 'image/jpeg; charset=utf-8']) {
    calls.length = 0;
    assert.equal((await request({contentType})).status, 400);
    assert.equal(calls.length, 0);
  }
});

test('only admin game-list responses request EXIF and team confirmation responses omit it', async () => {
  const adminList = await invoke(handlers['GET /:gameId'], {
    params: {gameId: 'game'},
    session: {passport: {user: 'admin'}}
  });
  assert.equal(calls.at(-1)[0], 'list');
  assert.equal(calls.at(-1)[1], 'game');
  assert.equal(calls.at(-1)[2].includeExif, true);
  assert.ok(adminList.data[0].exif);

  adminRights = false;
  const publicList = await invoke(handlers['GET /:gameId'], {
    params: {gameId: 'game'},
    session: {passport: {user: 'player'}}
  });
  assert.equal(calls.at(-1)[0], 'list');
  assert.equal(calls.at(-1)[1], 'game');
  assert.equal(calls.at(-1)[2].includeExif, false);
  assert.equal(publicList.data[0].exif, undefined);

  const teamList = await invoke(handlers['GET /:gameId/:teamId'], {
    params: {gameId: 'game', teamId: 'team'},
    session: {passport: {user: 'player'}}
  });
  assert.equal(calls.at(-1)[0], 'list');
  assert.equal(calls.at(-1)[1], 'game');
  assert.deepEqual({...calls.at(-1)[2]}, {teamId: 'team', uploaded: true});
  assert.equal(teamList.data[0].exif, undefined);

  const confirmation = await invoke(handlers['/confirm/:id'], {params: {id: 'picture'}, body: {}});
  assert.equal(confirmation.data.exif, undefined);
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