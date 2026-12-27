/**
 * Tests team account socket events
 * Ferropoly Main
 * Created: 27.12.2026
 * Copyright © Ferropoly
 */

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const path = require('node:path');
const _ = require('lodash');
const {DateTime} = require('luxon');

/** Loads the team account module with isolated dependencies for socket assertions. */
function loadTeamAccount(dependencies) {
  const filename = path.join(__dirname, '../../main/lib/accounting/teamAccount.js');
  const source = readFileSync(filename, 'utf8');
  const module = {exports: {}};
  const dependencyMap = {
    lodash: _,
    './../../../common/models/accounting/teamAccountTransaction': dependencies.teamAccountTransaction,
    '../../../common/lib/logger': {getLogger: () => ({info() {}, error() {}})},
    luxon: {DateTime},
    '../../../common/models/teamModel': {},
    '../../../common/models/accounting/teamAccountTransactionTypes': {
      TEAM_TRANSACTION_HOURLY_FEE: 'hourly-fee',
      TEAM_TRANSACTION_UNDEFINED: 'undefined',
      TEAM_TRANSACTION_CHANCELLERY: 'chancellery'
    },
    '../ferroSocket': {get: () => dependencies.socket}
  };
  const localRequire = request => dependencyMap[request];
  new Function('require', 'module', 'exports', source)(localRequire, module, module.exports);
  return module.exports;
}

/** Loads the browser socket class with isolated store dependencies for handler assertions. */
function loadSocketHandlers(teamAccountStore) {
  const filename = path.join(__dirname, '../../webapp-v4/lib/FerropolySocket.js');
  const source = readFileSync(filename, 'utf8')
      .replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*/gm, '')
      .replace('export {FerropolySocket};', 'return FerropolySocket;');
  const dependencies = {
    EventEmitter: class {},
    io: () => {},
    useTeamAccountStore: () => teamAccountStore,
    usePropertyStore: () => ({}),
    usePicBucketStore: () => ({}),
    useTravelLogStore: () => ({}),
    getMapRoutesInstance: () => ({}),
    useGameLogStore: () => ({}),
    useChancelleryStore: () => ({})
  };
  const FerropolySocket = new Function(...Object.keys(dependencies), source)(...Object.values(dependencies));
  return Object.create(FerropolySocket.prototype).getHandlers();
}

test('Start money uses the admin team-account event channel', async () => {
  const adminEvents = [];
  const teamAccountTransaction = {
    Model: class {
      constructor() {
        this.transaction = {};
      }
    },
    book: async () => {}
  };
  const teamAccount = loadTeamAccount({
    teamAccountTransaction,
    socket: {
      emitToAdmins: (gameId, channel, payload) => adminEvents.push({gameId, channel, payload}),
      emitToTeam() {}
    }
  });
  teamAccount.init();

  await teamAccount.payInterest('team-1', 'game-1', 500);

  assert.equal(adminEvents.length, 1);
  assert.equal(adminEvents[0].channel, 'admin-team-account');
  assert.equal(adminEvents[0].payload.cmd, 'onTransaction');
  assert.equal(adminEvents[0].payload.data.teamId, 'team-1');
});

test('admin team-account channel reloads the team account entries', () => {
  const accountLoads = [];
  const handlers = loadSocketHandlers({
    loadTeamAccountEntries: (...args) => {
      accountLoads.push(args);
      return Promise.resolve();
    }
  });

  assert.deepEqual(Object.keys(handlers).filter(channel => channel.startsWith('admin-team-')), ['admin-team-account']);
  handlers['admin-team-account']({cmd: 'onTransaction', data: {gameId: 'game-1', teamId: 'team-1'}});

  assert.deepEqual(accountLoads, [['game-1', 'team-1']]);
});