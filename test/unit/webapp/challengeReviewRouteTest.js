const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

const handlers = {};
let rights = {hasAdminRights: true};
let challenges = [{reward: {min: 1000, max: 5000}}];
let saved;
let result = {_id: 'contribution', review: {accomplished: true}};
const route = SandboxedModule.require(path.join(__dirname, '../../../main/routes/challengeContribute'), {
  requires: {
    express: {Router: () => ({get: () => {}, post: (url, handler) => handlers[url] = handler})},
    '../../common/models/challengeContributionModel': {addReview: async (...args) => { saved = args; return result; }},
    '../../common/models/challengeModel': {getChallenge: async () => { if (challenges instanceof Error) throw challenges; return challenges[0] ?? null; }},
    '../lib/accounting/teamAccount': {receiveFromBank: async () => {}},
    '../lib/gameCache': {getGameData: async () => ({teams: new Map()})},
    '../lib/gameLog': {addEntry: async () => {}},
    '../../common/models/accounting/teamAccountTransactionTypes': {TEAM_TRANSACTION_CHALLENGE: 'challenge'},
    '../../common/lib/logger': {getLogger: () => ({error: () => {}})},
    '../lib/accessor': {admin: 2, verify: async () => rights},
    '../lib/ferroSocket': {get: () => ({emitToAdmins() {}, emitToTeam() {}})},
    lodash: require('lodash')
  }
});
route.init({use: () => {}});

async function post(body = {}, session = {authToken: 'token', passport: {user: 'admin'}}) {
  const res = {statusCode: 200, status(code) { this.statusCode = code; return this; }, send(value) { this.body = value; return this; }};
  await handlers['/:gameId/:challengeId/:teamId/review']({params: {gameId: 'game', challengeId: 'challenge', teamId: 'team'}, session, body: {authToken: 'token', accomplished: true, reward: 5000, ...body}}, res);
  return res;
}

test('review requires a session token and actual administrator rights', async () => {
  assert.equal((await post({}, {})).statusCode, 401);
  rights = {userHasAdminRights: false};
  assert.equal((await post()).statusCode, 401);
  rights = {hasAdminRights: true};
});

test('review validates types, rejected comments and challenge reward limits', async () => {
  for (const body of [
    {accomplished: 'true'}, {reward: '1000'}, {reward: -1}, {reward: 999}, {reward: 5001},
    {reward: Infinity}, {comment: null}, {accomplished: false, reward: 0, comment: 'zu kurz'},
    {accomplished: false, reward: 1000, comment: 'Eine ausreichend lange Begründung'}
  ]) assert.equal((await post(body)).statusCode, 400, JSON.stringify(body));
});

test('review saves normalized values and reports missing records', async () => {
  let response = await post({comment: '  gut  ', reward: 5000});
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.review, {accomplished: true});
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), ['game', 'challenge', 'team', {accomplished: true, reward: 5000, comment: 'gut'}]);
  response = await post({accomplished: false, reward: 0, comment: '  Eine ausreichend lange Begründung  '});
  assert.equal(response.statusCode, 200);
  assert.equal(saved[3].comment, 'Eine ausreichend lange Begründung');
  challenges = [];
  assert.equal((await post()).statusCode, 404);
  challenges = [{reward: {min: 1000, max: 5000}}];
  result = null;
  assert.equal((await post()).statusCode, 404);
  challenges = new Error('database unavailable');
  const error = await post();
  assert.equal(error.statusCode, 500);
  assert.equal(error.body.message, 'Problem beim Speichern der Bewertung');
});

test('reduced reward requires a trimmed comment of at least 20 characters', async () => {
  challenges = [{reward: {min: 1000, max: 5000}}];
  result = {_id: 'contribution', review: {accomplished: true}};
  assert.equal((await post({reward: 3000, comment: ''})).statusCode, 400);
  assert.equal((await post({reward: 3000, comment: '  1234567890123456789  '})).statusCode, 400);
  assert.equal((await post({reward: 3000, comment: '  12345678901234567890  '})).statusCode, 200);
  assert.equal(saved[3].comment, '12345678901234567890');
  assert.equal((await post({reward: 5000, comment: ''})).statusCode, 200);
});