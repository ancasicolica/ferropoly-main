const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

let gameplay = {internal: {owner: 'admin@example.com', gameDataPublic: false}};
const team = {data: {teamLeader: {email: 'player@example.com'}, members: [{login: 'member@example.com'}]}};
const accessor = SandboxedModule.require(path.join(__dirname, '../../../main/lib/accessor'), {
  requires: {
    './gameCache': {getGameData: async () => ({gameplay, teams: new Map([['team-1', team]])})},
    '../../common/lib/logger': {getLogger: () => ({debug: () => {}, info: () => {}})},
    lodash: require('lodash')
  }
});

test('admins can load all challenge contributions during a game', async () => {
  gameplay = {internal: {owner: 'admin@example.com', gameDataPublic: false}};
  assert.equal((await accessor.verifyPlayerOfGame('admin@example.com', 'game-1')).hasAdminRights, true);
});

test('team members can load all challenge contributions only after the game is public', async () => {
  gameplay = {internal: {owner: 'admin@example.com', gameDataPublic: false}};
  await assert.rejects(accessor.verifyPlayerOfGame('player@example.com', 'game-1'));
  gameplay = {internal: {...gameplay.internal, gameDataPublic: true}};
  assert.equal((await accessor.verifyPlayerOfGame('player@example.com', 'game-1')).hasAdminRights, false);
  assert.equal((await accessor.verifyPlayerOfGame('member@example.com', 'game-1')).hasAdminRights, false);
});

test('unrelated users cannot load all challenge contributions after the game', async () => {
  gameplay = {internal: {...gameplay.internal, gameDataPublic: true}};
  await assert.rejects(accessor.verifyPlayerOfGame('outsider@example.com', 'game-1'));
});