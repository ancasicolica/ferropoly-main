/**
 * Ferropoly Main
 *
 * This is the "real" application file
 * Created by kc on 14.04.15.
 */

// IMPORTANT: Make sure to import `instrument.js` at the top of your file.
// If you're using ECMAScript Modules (ESM) syntax, use `import "./instrument.js";`
require('./instrument.js');

// Logging has highest prio
const settings = require('./settings');
const logging  = require('../common/lib/logger');
logging.init(settings.logger);
const logger = logging.getLogger('editor-app');


const express      = require('express');
const path         = require('path');
const cookieParser = require('cookie-parser');
const bodyParser   = require('body-parser');
const passport     = require('passport');
const flash        = require('connect-flash');
const session      = require('express-session');
const compression  = require('compression');
const {MongoStore} = require('connect-mongo');
const {DateTime}   = require('luxon');
const {v4: uuid}   = require('uuid');

// Model includes
const users        = require('../common/models/userModel');
const ferropolyDb  = require('../common/lib/ferropolyDb');
const teamPosition = require('./lib/teams/teamPosition');

// Routes includes
const login                     = require('./routes/login');
const joinRoute                 = require('./routes/join');
const authtoken                 = require('./routes/authtoken');
const ferroSocket               = require('./lib/ferroSocket');
const autopilot                 = require('./lib/autopilot');
const authStrategy              = require('../common/lib/authStrategy')(settings, users);
const infoRoute                 = require('../common/routes/info');
const aboutRoute                = require('../common/routes/about');
const challengeRoute            = require('../common/routes/challenges');
const picBucketRoute            = require('./routes/picBucketRoute');
const gameplay                  = require('./routes/gameplay');
const challengeContribution = require('./routes/challengeContribute');
const {chromeDevtoolsWorkspace} = require('../common/lib/devtoolsWorkspace');


require('./lib/mainCronjobs').init();
require('../common/lib/mailer').init(settings);

logger.warn('**** FERROPOLY MAIN START DETECTED ****');
logger.info('Ferropoly Copyright (C) 2015-2026 Christian Kuster, CH-8342 Wernetshausen');
logger.info('This program comes with ABSOLUTELY NO WARRANTY;');
logger.info('This is free software, and you are welcome to redistribute it');
logger.info('under certain conditions; see www.ferropoly.ch for details.');
logger.info(`Google Cloud Logging: ${settings.logger.google.enabled}`)
const app = express();

/**
 * Initialize DB connection has to be only once for all models
 */
async function initMain() {
  await ferropolyDb.init(settings)

  const server = require('http').Server(app);

  // view engine setup
  app.set('views', path.join(__dirname, 'views'));
  app.set('view engine', 'pug');

  logging.setExpressLogger(app);
  app.use(bodyParser.json());
  app.use(bodyParser.urlencoded({extended: false}));
  app.use(cookieParser());

  // Using compression speeds up the connection (and uses much less data for mobile)
  app.use(compression());

  // Chrome tools
  app.use(chromeDevtoolsWorkspace());

  // Non authenticated pages
  app.use('/info', require('./routes/info'));
  app.use('/summary', require('./routes/summary'));
  app.use('/rules', require('./routes/rules'));
  app.use('/appinfo', infoRoute(settings));
  app.use('/gamecache/', require('./routes/gamecache'));
  app.use('/debug/', require('./routes/debug'));

  // Serve robots.txt
  app.get('/robots.txt', function (req, res) {
    res.type('text/plain');
    res.send('#Bloody crawlers stay away, there is nothing to see\nUser-agent: *\nDisallow: /');
  });
  // Define Strategy, login
  passport.use(authStrategy.googleStrategy);
  passport.use(authStrategy.localStrategy);
  passport.use(authStrategy.microsoftStrategy);
  // Session serializing of the user
  passport.serializeUser(authStrategy.serializeUser);
  // Session deserialisation of the user
  passport.deserializeUser(authStrategy.deserializeUser);
  // required for passport: configuration
  app.use(session({
    secret:            'ferropolyIsAGameWithAVeryLargePlayground',
    resave:            true,
    saveUninitialized: false,
    httpOnly:          false,
    cookie:            {
      secure: 'auto'
    },
    genid:             function () {
      return 'MAIN_' + DateTime.now().toISO() + '_' + uuid();
    },
    store:             MongoStore.create({mongoUrl: settings.locationDbSettings.mongoDbUrl, ttl: 2 * 24 * 60 * 60}),
    name:              'ferropoly-spiel'
  }));
  app.use(passport.initialize());
  app.use(passport.session()); // persistent login sessions
  app.use(flash()); // use connect-flash for flash messages stored in session
  app.use(express.static(path.join(__dirname, 'public')));

  // Set auth route
  require('../common/routes/auth')(app);

  // Routes initialisation
  app.use('/appinfo', require('../common/routes/info'));
  app.use('/images', require('../common/routes/images'));
  login.init(app, settings);
  gameplay.init(app);
  challengeContribution.init(app);
  app.use('/', require('./routes/index'));
  app.use('/test', require('./routes/test'));
  app.use('/cron', require('./routes/cron'));
  // Authentication checked by accessor (free read after game, protected during game)
  app.use('/properties', require('./routes/properties'));
  app.use('/teamAccount', require('./routes/teamAccount'));
  app.use('/propertyAccount', require('./routes/propertyAccount'));
  app.use('/picbucket', picBucketRoute);
  app.use('/chancellery', require('./routes/chancellery'));
  app.use('/static', require('./routes/static'));
  //
  app.use('/reception', require('./routes/reception'));
  app.use('/marketplace', require('./routes/marketplace'));
  app.use('/statistics', require('./routes/statistics'));
  app.use('/download', require('./routes/download'));
  app.use('/storno', require('./routes/storno'));
  app.use('/travellog', require('./routes/travellog'));
  app.use('/userinfo', require('./routes/userinfo'));
  app.use('/account', require('./routes/account'));
  app.use('/checkin', require('./routes/checkin'));
  app.use('/gameplays', require('./routes/gameplays'));
  app.use('/team', require('./routes/team'));
  app.use('/agb', require('../common/routes/agb'));
  app.use('/join', joinRoute);
  app.use('/anmelden', joinRoute);

  aboutRoute.init(app, settings);
  challengeRoute.init(app, settings);
  authtoken.init(app);

  app.set('port', settings.server.port);
  app.set('ip', settings.server.host);
  ferroSocket.create(server);

  // Now it is time to start the scheduler (after initializing ferroSocket, is required by marketplace)
  const gameScheduler = require('./lib/gameScheduler');
  require('./lib/accounting/marketplace').createMarketplace(gameScheduler);
  require('./lib/summaryMailer').createMailer(gameScheduler);
  require('./lib/accounting/challengeHandler').init(gameScheduler);

  gameScheduler.update(err => {
    if (err) {
      logger.warn('Error while updating scheduler', err);
    }
  });

  // catch 404 and forward to error handler
  app.use(function (req, res) {
    logger.debug('Page not found', req.url);
    res.status(404);

    res.render('error/404', {
      message: 'Nicht gefunden',
      url:     req.url,
      error:   {status: 404}
    });
  });

  // development error handler
  // will print stacktrace
  if (app.get('env') === 'development') {
    app.use(function (err, req, res) {
      let status    = err.status || 500;
      let errorPage = 'error';
      res.status(status);
      switch (status) {
        case 401:
          errorPage = 'error/401';
          break;
        case 403:
          errorPage = 'error/403';
          break;
        case 404:
          errorPage = 'error/404';
          break;
        case 500:
          errorPage = 'error/500';
          break;
      }
      res.render(errorPage, {
        message: err.message,
        error:   err
      });
    });
  }

  // production error handler
  // no stacktraces leaked to user
  app.use(function (err, req, res) {
    let status    = err.status || 500;
    let errorPage = 'error';
    res.status(status);
    switch (status) {
      case 401:
        errorPage = 'error/401';
        break;
      case 403:
        errorPage = 'error/403';
        break;
      case 404:
        errorPage = 'error/404';
        break;
    }
    res.render(errorPage, {
      message: err.message,
      error:   {}
    });
  });

  server.listen(settings.server.port, settings.server.host, () => {
    logger.debug(`Node server started on ${app.get('ip')} at port ${app.get('port')}`);

    teamPosition.init();
    autopilot.init(settings);

    logger.info('Ferropoly Main server listening on port ' + app.get('port'));
  });
}

initMain().catch(err => {
  console.error('Serious problem in initMain', err);
});
