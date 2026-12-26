/**
 * Pic Bucket Route: about uploading images (and getting them again)
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 01.03.23
 **/

const express               = require('express');
const router                = express.Router();
const accessor              = require('../lib/accessor');
const _                     = require('lodash');
const picBucket             = require('../lib/picBucket')(require('../settings').picBucket);
const logger                = require('../../common/lib/logger').getLogger('picBucketRoute');
const challengeContribution = require('../../common/models/challengeContributionModel');
const challengeModel        = require('../../common/models/challengeModel');
const ferroSocketHandler = require('../lib/ferroSocket');

/**
 * Route announcing a picture: intendion to upload, but pic is not uploaded yet
 */
router.post('/announce/:gameId/:teamId', (req, res) => {
  const gameId           = req.params.gameId;
  const teamId           = req.params.teamId;
  const propertyId       = req.body.propertyId;
  const challengeId      = req.body.challengeId;
  const contentType      = req.body.contentType || 'image/jpeg';
  const message          = req.body.message;
  const position         = req.body.position;
  const exif             = req.body.exif;
  const lastModifiedDate = req.body.lastModifiedDate;
  const user             = _.get(req.session, 'passport.user', 'nobody');

  if (!req.body.authToken) {
    return res.status(401).send({message: 'Permission denied (1)'});
  }
  if (req.body.authToken !== req.session.authToken) {
    logger.info(`Authtoken mismatch for ${user}: ${req.body.authToken} vs ${req.session.authToken}`, req.session);
    return res.status(401).send({message: 'Permission denied (2)'});
  }

  if (!['image/jpeg', 'video/mp4', 'video/quicktime',
        'video/webm'].includes(contentType) || (contentType.startsWith('video/') && !challengeId)) {
    return res.status(400).send({message: 'Nicht unterstützter Medientyp'});
  }

  if (challengeId && typeof challengeId !== 'string') {
    return res.status(400).send({message: 'Ungültige Challenge'});
  }

  accessor.verifyPlayer(user, gameId, teamId).then(async () => {
    try {
      if (challengeId) {
        const challenge = await challengeModel.getChallenge(gameId, challengeId);
        if (!challenge) {
          return res.status(404).send({message: 'Challenge nicht gefunden'});
        }
        const proofType = contentType === 'image/jpeg' ? 'picture' : 'video';
        if (_.get(challenge, `proof.${proofType}`) !== true) {
          return res.status(400).send({message: 'Medientyp für diese Challenge nicht erlaubt'});
        }
      }
      const info = await picBucket.announceUpload(gameId, teamId, {
        propertyId,
        message,
        user,
        position,
        exif,
        lastModifiedDate,
        challengeId,
        contentType
      });
      if (challengeId) {
        await challengeContribution.addContribution(gameId, challengeId, teamId, {picBucketId: info.id});
        const ferroSocket = ferroSocketHandler.get();
        ferroSocket.emitToAdmins(gameId, 'challenge-contribution', {challengeId, teamId});
      }
      return res.send(info);
    }
    catch (err) {
      return res.status(500).send({message: err.message});
    }
  }).catch(err => {
    return res.status(401).send({message: 'Diese Aktion ist nicht erlaubt', err: err.message});
  })
});

/**
 * Confirms an upload
 */
router.post('/confirm/:id', (req, res) => {
  // No need for auth checks, the id is too specific for abuse, don't waste time
  const position = req.body.position;

  picBucket.confirmUpload(req.params.id, {position})
    .then(doc => {
      if (!doc) {
        return res.status(404).send({message: 'not found'});
      }
      const responseDoc = doc.toObject ? doc.toObject() : {...doc};
      delete responseDoc.exif;
      res.send(responseDoc);
    })
    .catch(err => {
      return res.status(500).send({message: err.message});
    })
});

/**
 * assigns a picture to a location
 */
router.post('/assign/:id', (req, res) => {
  const propertyId = req.body.propertyId;

  picBucket.assignProperty(req.params.id, propertyId)
    .then(() => {
      res.send({});
    })
    .catch(err => {
      return res.status(500).send({message: err.message});
    })
});

/**
 * hides / unhides a picture
 */
router.post('/hide/:id', (req, res) => {
  const hidden = req.body.hidden;

  picBucket.setHiddenStatus(req.params.id, hidden)
    .then(() => {
      res.send({});
    })
    .catch(err => {
      return res.status(500).send({message: err.message});
    })
});

/**
 * Returns ALL images for a game, for admins only during the game, afterwards public (done in accessor)
 */
router.get('/:gameId', (req, res) => {
  const gameId = req.params.gameId;
  const user   = _.get(req.session, 'passport.user', 'nobody');
  accessor.verify(user, gameId, accessor.admin)
    .then(rights => {
      picBucket.list(gameId, {uploaded: true, includeExif: rights?.hasAdminRights === true})
        .then(list => {
          res.send(list);
        })
        .catch(err => {
          return res.status(500).send({message: err.message});
        })
    })
    .catch(err => {
      return res.status(403).send({message: 'Access right error: ' + err.message});
    })
});


/**
 * Returns the images of a team
 */
router.get('/:gameId/:teamId', (req, res) => {
  const gameId = req.params.gameId;
  const teamId = req.params.teamId;
  const user   = _.get(req.session, 'passport.user', 'nobody');
  accessor.verifyPlayer(user, gameId, teamId)
    .then(() => {
      picBucket.list(gameId, {teamId, uploaded: true})
        .then(list => {
          res.send(list);
        })
        .catch(err => {
          return res.status(500).send({message: err.message});
        })
    })
    .catch(err => {
      return res.status(403).send({message: 'Access right error: ' + err.message});
    })
});


module.exports = router;
