/**
 * Tests EXIF access boundaries for PicBucket socket notifications in ferropoly-main.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 26.12.2026
 */

const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

const picBucket = new EventEmitter();
const logs = [];
const socketModule = SandboxedModule.require(path.join(__dirname, '../../../main/lib/ferroSocket'), {
  requires: {
    '../../common/lib/authTokenManager': {},
    '../../common/lib/logger': {getLogger: () => ({
      debug: (...entry) => logs.push(entry),
      info() {},
      warn() {},
      error() {}
    })},
    '../settings': {},
    '../settings.js': {picBucket: {}},
    lodash: require('lodash'),
    './accessor': {},
    uuid: {v4: () => 'socket-message-id'},
    '../../common/models/gameLogModel': {},
    luxon: {DateTime: {}},
    './picBucket': () => picBucket,
    'socket.io': () => ({on() {}}),
    'node:events': EventEmitter
  }
});

test('sends EXIF only to admin sockets and redacts it from debug logs', () => {
  const socketManager = socketModule.create({});
  const adminEvents = [];
  const teamEvents = [];
  socketManager.sockets.game = [
    {ferropoly: {isAdmin: true}, emit: (channel, data) => adminEvents.push({channel, data})},
    {ferropoly: {isPlayer: true, teamId: 'team'}, emit: (channel, data) => teamEvents.push({channel, data})}
  ];
  const exif = {captureDate: new Date('2026-12-26T08:00:00.000Z'), position: {lat: 46, lng: 7}};
  const picture = {
    _id: 'picture',
    gameId: 'game',
    teamId: 'team',
    exif,
    toObject() {
      return {_id: this._id, gameId: this.gameId, teamId: this.teamId, exif: this.exif};
    }
  };

  picBucket.emit('new', picture);

  assert.equal(adminEvents[0].channel, 'pic');
  assert.equal(adminEvents[0].data.exif, exif);
  assert.equal(teamEvents[0].channel, 'pic');
  assert.equal(teamEvents[0].data.exif, undefined);
  assert.equal(teamEvents[0].data.msgId, 'socket-message-id');
  const adminLog = logs.find(([message]) => message.includes('emitToAdmins'))[1];
  assert.equal(adminLog.data.exif, '[redacted]');
});