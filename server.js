const express = require('express');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const path = require('path');
const { db, isProduction, initDB } = require('./db');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Set view engine and static files directory
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false }));  // Parse form data
app.use(express.static(path.join(__dirname, 'public')));  // Serve static files

// Configure session middleware (for login sessions)
// app.use(session({
//   secret: 'CHANGE_THIS_SECRET',       // Session secret (change in production)
//   resave: false,
//   saveUninitialized: false
// }));


app.use(session({
  secret: process.env.SESSION_SECRET || 'CHANGE_THIS_SECRET',
  resave: false,
  saveUninitialized: false
}));


// Initialize Passport and sessions:contentReference[oaicite:2]{index=2}
app.use(passport.initialize());
app.use(passport.session());

// Passport local strategy for authentication using email & password
passport.use(new LocalStrategy({ usernameField: 'email' }, (email, password, done) => {
  // Find user by email in the appropriate database
  if (!isProduction) {
    db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
      if (err) return done(err);
      if (!user) return done(null, false);
      // Compare provided password with hashed password in DB
      bcrypt.compare(password, user.password, (err, isMatch) => {
        if (err) return done(err);
        if (!isMatch) return done(null, false);
        return done(null, user);
      });
    });
  } else {
    db.query('SELECT * FROM users WHERE email=$1', [email], (err, result) => {
      if (err) return done(err);
      const user = result.rows[0];
      if (!user) return done(null, false);
      bcrypt.compare(password, user.password, (err, isMatch) => {
        if (err) return done(err);
        if (!isMatch) return done(null, false);
        return done(null, user);
      });
    });
  }
}));

// Configure Passport to serialize and deserialize user info for sessions
passport.serializeUser((user, done) => {
  done(null, user.id);
});
passport.deserializeUser((id, done) => {
  if (!isProduction) {
    db.get('SELECT id, name, email, is_admin FROM users WHERE id = ?', [id], (err, user) => {
      if (err) return done(err);
      done(null, user);
    });
  } else {
    db.query('SELECT id, name, email, is_admin FROM users WHERE id=$1', [id], (err, result) => {
      if (err) return done(err);
      done(null, result.rows[0]);
    });
  }
});

// Import route modules
const authRoutes = require('./routes/auth');
const surveyRoutes = require('./routes/survey');

// Mount routes
app.use('/auth', authRoutes);
app.use('/', surveyRoutes);

// Define a default homepage redirect based on login status
app.get('/', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.redirect('/auth/login');
  }
  // If logged in:
  return req.user.is_admin ? res.redirect('/admin') : res.redirect('/survey');
});

// Initialize database and start server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database', err);
});
