/**
 * The route accessing challenge contributions
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 12.12.2026
 **/

const express               = require('express');
const router                = express.Router();
const challengeContribution = require('../../common/models/challengeContributionModel');
const logger                = require('../../common/lib/logger').getLogger('routes:challengeContribution');
const accessor              = require('../lib/accessor');
const _                     = require('lodash');

async function handleGetContributions(req, res, gameId, challengeId = null, teamId = null) {
  const user = _.get(req.session, 'passport.user', 'nobody');
  try {
    await accessor.verifyPlayer(user, gameId, teamId);
    const contributions = await challengeContribution.getContributions(gameId, challengeId, teamId);
    return res.send(contributions);
  }
  catch (err) {
    logger.error(err);
    return res.status(401).send({message: 'Zugriff nicht möglich'});
  }
}

router.get('/:gameId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId);
});

router.get('/:gameId/:challengeId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, req.params.challengeId);
});

router.get('/:gameId/:challengeId/:teamId', async function (req, res) {
  await handleGetContributions(req, res, req.params.gameId, req.params.challengeId, req.params.teamId);
});

router.post('/:gameId', async function (req, res) {
  if (!req.body?.authToken || req.body.authToken !== req.session?.authToken || !req.session?.passport?.user) {
    return res.status(401).send({message: 'Kein Zugriff möglich, bitte einloggen'});
  }
  const gameId = req.params.gameId;
  const challengeId = req.body.challengeId;
  const teamId = req.body.teamId;
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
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
    return res.send(contribution);
  }
  catch (err) {
    logger.error(err);
    return res.status(500).send({message: `Problem beim Speichern: ${err.message}`});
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
