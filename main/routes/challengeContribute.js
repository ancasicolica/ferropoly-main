/**
 * The route accessing challenge contributions
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 12.12.2026
 **/

const express                      = require('express');
const router                       = express.Router();
const challengeContribution        = require('../../common/models/challengeContributionModel');
const challengeModel               = require('../../common/models/challengeModel');
const logger                       = require('../../common/lib/logger').getLogger('routes:challengeContribution');
const accessor                     = require('../lib/accessor');
const _                            = require('lodash');
const {receiveFromBank}            = require('../lib/accounting/teamAccount');
const {TEAM_TRANSACTION_CHALLENGE} = require('../../common/models/accounting/teamAccountTransactionTypes');
const ferroSocketHandler           = require('../lib/ferroSocket');
const gameLog = require('../lib/gameLog');
const gameCache = require('../lib/gameCache');

async function handleGetContributions(req, res, gameId, challengeId = null, teamId = null, allTeams = false) {
  const user = _.get(req.session, 'passport.user', 'nobody');
  try {
    if (allTeams) {
      await accessor.verifyPlayerOfGame(user, gameId);
    } else {
      await accessor.verifyPlayer(user, gameId, teamId);
    }
    const contributions = await challengeContribution.getContributions(gameId, challengeId, teamId);
    return res.send(contributions);
  }
  catch (err) {
    logger.error(err);
    return res.status(401).send({message: 'Zugriff nicht möglich'});
  }
}

router.get('/:gameId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, null, null, true);
});

router.get('/:gameId/:challengeId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, req.params.challengeId, null, true);
});

/** Gets all challenge contributions for a team. */
router.get('/:gameId/team/:teamId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, null, req.params.teamId);
});

router.get('/:gameId/:challengeId/:teamId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, req.params.challengeId, req.params.teamId);
});

/**
 * Adds a text contribution to a challenge
 */
router.post('/:gameId', async function (req, res) {
  if (!req.body?.authToken || req.body.authToken !== req.session?.authToken || !req.session?.passport?.user) {
    return res.status(401).send({message: 'Kein Zugriff möglich, bitte einloggen'});
  }
  const gameId      = req.params.gameId;
  const challengeId = req.body.challengeId;
  const teamId      = req.body.teamId;
  const text        = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!gameId || !challengeId || !teamId || !text) {
    return res.status(400).send({message: 'Challenge, Team und Text müssen angegeben werden'});
  }
  const user = _.get(req.session, 'passport.user', 'nobody');
  try {
    await accessor.verifyPlayer(user, gameId, teamId);
  }
  catch (err) {
    logger.error(err);
    return res.status(401).send({message: 'Zugriff nicht möglich'});
  }
  try {
    const contribution = await challengeContribution.addContribution(gameId, challengeId, teamId, {text});
    res.send(contribution);
    const ferroSocket = ferroSocketHandler.get();
    return ferroSocket.emitToAdmins(gameId, 'challenge-contribution', {challengeId, teamId});
  }
  catch (err) {
    logger.error(err);
    return res.status(500).send({message: `Problem beim Speichern: ${err.message}`});
  }
});

/**
 * Adding a review
 */
router.post('/:gameId/:challengeId/:teamId/review', async function (req, res) {
  if (!req.body?.authToken || req.body.authToken !== req.session?.authToken || !req.session?.passport?.user) {
    return res.status(401).send({message: 'Kein Zugriff möglich, bitte einloggen'});
  }
  const {gameId, challengeId, teamId} = req.params;
  try {
    const rights = await accessor.verify(req.session.passport.user, gameId, accessor.admin);
    if (!rights?.hasAdminRights) {
      return res.status(401).send({message: 'Zugriff nicht möglich'});
    }
  }
  catch (err) {
    logger.error(err);
    return res.status(401).send({message: 'Zugriff nicht möglich'});
  }

  const {accomplished, reward} = req.body;
  const comment                = req.body.comment === undefined ? '' : req.body.comment;
  if (typeof accomplished !== 'boolean' || typeof comment !== 'string' ||
    (!accomplished && comment.trim().length < 20) || typeof reward !== 'number' ||
    !Number.isFinite(reward) || reward < 0 || (!accomplished && reward !== 0)) {
    return res.status(400).send({message: 'Ungültige Bewertung'});
  }
  try {
    const challenge = await challengeModel.getChallenge(gameId, challengeId);
    if (!challenge) {
      return res.status(404).send({message: 'Challenge nicht gefunden'});
    }
    const min = challenge.reward?.min;
    const max = challenge.reward?.max;
    if (accomplished && (!Number.isFinite(min) || !Number.isFinite(max) || min > max || reward < min || reward > max)) {
      return res.status(400).send({message: 'Belohnung ausserhalb der Challenge-Grenzen'});
    }
    if (accomplished && reward < max && comment.trim().length < 20) {
      return res.status(400).send({message: 'Bitte eine Begründung mit mindestens 20 Zeichen eingeben'});
    }
    const contribution = await challengeContribution.addReview(gameId, challengeId, teamId, {
      accomplished,
      reward,
      comment: comment.trim()
    });
    if (!contribution) {
      return res.status(404).send({message: 'Beitrag nicht gefunden oder bereits bewertet'});
    }
    if (reward > 0) {
      // Pay to account
      await receiveFromBank(teamId, gameId, reward, `Belohnung für erfüllte Challenge "${challenge?.title}"`, TEAM_TRANSACTION_CHALLENGE);
      const gameInfo =  await gameCache.getGameData(gameId);

      const teamName = gameInfo.teams.get(teamId)?.data?.name ?? 'unbekannt';
      await gameLog.addEntry({
        gameId:    gameId,
        title:     `${teamName} hat die Challenge "${challenge.title}" erfüllt.`,
        saveTitle: `${teamName} hat die Challenge "${challenge.title}" erfüllt.`,
        category:  gameLog.CAT_GENERAL
      });
    }
    res.send(contribution);
    const ferroSocket = ferroSocketHandler.get();
    ferroSocket.emitToAdmins(gameId, 'challenge-review', {challenge, contribution});
    ferroSocket.emitToTeam(gameId, contribution.teamId, 'challenge-review', {
      contribution, challenge: {
        title: challenge.title,
        _id:   challenge._id
      }
    });
  }
  catch (err) {
    logger.error(err);
    return res.status(500).send({message: 'Problem beim Speichern der Bewertung'});
  }
});

/**
 * The exports: an init function only
 * @type {{init: Function}}
 */
module.exports = {
  init: function (app) {
    app.use('/challengeContribute', router);
  }
};
