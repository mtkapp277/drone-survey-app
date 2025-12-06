const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const passport = require('passport');
const { db, isProduction } = require('../db');

// Register page (GET)
router.get('/register', (req, res) => {
  res.render('register');
});

// Handle registration form submission (POST)
router.post('/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.redirect('/auth/register');
  }

  // helper to query one row
  const findUserByEmail = (cb) => {
    if (!isProduction) {
      db.get('SELECT id FROM users WHERE email = ?', [email], cb);
    } else {
      db.query('SELECT id FROM users WHERE email=$1', [email], (err, result) => {
        if (err) return cb(err);
        cb(null, result.rows[0]);
      });
    }
  };

  findUserByEmail((err, existing) => {
    if (err) {
      console.error(err);
      return res.send('Registration error.');
    }
    if (existing) {
      // email taken
      return res.redirect('/auth/register');
    }

    bcrypt.hash(password, 10, (err, hash) => {
      if (err) {
        console.error(err);
        return res.send('Registration error.');
      }

      // decide if first user should be admin
      const countSql = 'SELECT COUNT(*) AS count FROM users';
      const handleCount = (err2, rowOrResult) => {
        if (err2) {
          console.error(err2);
          return res.send('Registration error.');
        }
        const count = isProduction
          ? parseInt(rowOrResult.rows[0].count, 10)
          : rowOrResult.count;
        const isAdminFlag = count === 0; // first user is admin

        if (!isProduction) {
          db.run(
            'INSERT INTO users (name, email, password, is_admin) VALUES (?, ?, ?, ?)',
            [name, email, hash, isAdminFlag ? 1 : 0],
            function (err3) {
              if (err3) {
                console.error(err3);
                return res.send('Registration failed.');
              }
              return res.redirect('/auth/login');
            }
          );
        } else {
          db.query(
            'INSERT INTO users (name, email, password, is_admin) VALUES ($1,$2,$3,$4)',
            [name, email, hash, isAdminFlag],
            (err3) => {
              if (err3) {
                console.error(err3);
                return res.send('Registration failed.');
              }
              return res.redirect('/auth/login');
            }
          );
        }
      };

      if (!isProduction) {
        db.get(countSql, [], handleCount);
      } else {
        db.query(countSql, [], handleCount);
      }
    });
  });
});

// Login page (GET)
router.get('/login', (req, res) => {
  if (req.isAuthenticated()) return res.redirect('/');
  res.render('login');
});

// Handle login form (POST) via Passport
router.post(
  '/login',
  passport.authenticate('local', {
    successRedirect: '/',
    failureRedirect: '/auth/login',
  })
);

// Logout
router.get('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.redirect('/auth/login');
  });
});

module.exports = router;
