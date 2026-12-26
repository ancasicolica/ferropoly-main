/**
 * Handler in main for challenges
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 23.11.2026
 **/
const logger                                                = require('../../../common/lib/logger').getLogger('challengeHandler');
const ferroSocketLib                                        = require('../ferroSocket');
const challengeModel                                        = require('../../../common/models/challengeModel');
const gameLog                                               = require('../gameLog');
const {CHALLENGE_START, CHALLENGE_HALF_TIME, CHALLENGE_END} = require('../../../common/lib/schedulerEventTypes');

const init = function (scheduler) {
  const ferroSocket = ferroSocketLib.get();
  scheduler.on(CHALLENGE_START, async function (event) {
    try {
      logger.info(`${event.gameId}: Challenge ${event.reference} started`);
      const challenge = await challengeModel.getChallenge(event.gameId, event.reference);
      if (challenge) {
        ferroSocket.emitToGame(event.gameId, 'challenges', {type: CHALLENGE_START, challenge});
        await gameLog.addEntry({
          gameId:    event.gameId,
          title:     `Die Challenge "${challenge.title}" ist aktiv.`,
          saveTitle: `Die Challenge "${challenge.title}" ist aktiv.`,
          category:  gameLog.CAT_GENERAL
        });
        ferroSocket.emitGameLogMessageToGame(event.gameId, {title: `Die Challenge "${challenge?.title}" ist aktiv!`});
      } else {
        logger.warn('Challenge not found!', event);
      }
      event.callback(null, event);
    }
    catch (err) {
      logger.error(err);
      event.callback(err, event);
    }
  });

  scheduler.on(CHALLENGE_HALF_TIME, async function (event) {
    try {
      const challenge = await challengeModel.getChallenge(event.gameId, event.reference);
      logger.debug(`${event.gameId}: Challenge ${event.reference} half time`, challenge);
      ferroSocket.emitToGame(event.gameId, 'challenges', {type: CHALLENGE_HALF_TIME, challenge});
      event.callback(null, event);
    }
    catch (err) {
      logger.error(err);
      event.callback(err, event);
    }
  });

  scheduler.on(CHALLENGE_END, async function (event) {
    try {
      const challenge = await challengeModel.getChallenge(event.gameId, event.reference);
      logger.info(`${event.gameId}: Challenge ${event.reference} ended`, challenge);
      ferroSocket.emitToGame(event.gameId, 'challenges', {type: CHALLENGE_END, challenge});
      event.callback(null, event);
    }
    catch (err) {
      logger.error(err);
      event.callback(err, event);
    }
  });

}

module.exports = {
  init
}
