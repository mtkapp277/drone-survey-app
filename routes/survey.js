const express = require('express');
const router = express.Router();
const { db, isProduction } = require('../db');

// Auth guards
function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/auth/login');
}
function ensureAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user && req.user.is_admin) return next();
  res.status(403).send('Forbidden');
}

// GET survey form
router.get('/survey', ensureAuthenticated, (req, res) => {
  const userId = req.user.id;
  if (!isProduction) {
    db.get('SELECT * FROM submissions WHERE user_id = ?', [userId], (err, row) => {
      if (err) console.error(err);
      res.render('survey', { user: req.user, submission: row || {} });
    });
  } else {
    db.query('SELECT * FROM submissions WHERE user_id=$1', [userId], (err, result) => {
      if (err) console.error(err);
      const row = result.rows[0] || {};
      res.render('survey', { user: req.user, submission: row });
    });
  }
});

// POST survey form
router.post('/survey', ensureAuthenticated, (req, res) => {
  const userId = req.user.id;
  const answers = [
    req.body.q1,
    req.body.q2,
    req.body.q3,
    req.body.q4,
    req.body.q5,
    req.body.q6,
    req.body.q7,
    req.body.q8,
    req.body.q9,
    req.body.q10,
  ];

  if (!isProduction) {
    db.get('SELECT id FROM submissions WHERE user_id = ?', [userId], (err, row) => {
      if (err) console.error(err);
      if (row) {
        db.run(
          `UPDATE submissions SET
             q1=?, q2=?, q3=?, q4=?, q5=?,
             q6=?, q7=?, q8=?, q9=?, q10=?
           WHERE user_id=?`,
          [...answers, userId],
          (err2) => {
            if (err2) console.error(err2);
            res.redirect('/survey');
          }
        );
      } else {
        db.run(
          `INSERT INTO submissions
            (user_id, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [userId, ...answers],
          (err2) => {
            if (err2) console.error(err2);
            res.redirect('/survey');
          }
        );
      }
    });
  } else {
    db.query('SELECT id FROM submissions WHERE user_id=$1', [userId], (err, result) => {
      if (err) console.error(err);
      if (result.rows.length > 0) {
        db.query(
          `UPDATE submissions SET
             q1=$1, q2=$2, q3=$3, q4=$4, q5=$5,
             q6=$6, q7=$7, q8=$8, q9=$9, q10=$10
           WHERE user_id=$11`,
          [...answers, userId],
          (err2) => {
            if (err2) console.error(err2);
            res.redirect('/survey');
          }
        );
      } else {
        db.query(
          `INSERT INTO submissions
             (user_id, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [userId, ...answers],
          (err2) => {
            if (err2) console.error(err2);
            res.redirect('/survey');
          }
        );
      }
    });
  }
});

// Admin dashboard
router.get('/admin', ensureAdmin, (req, res) => {
  const sql = `
    SELECT users.name, users.email, submissions.*
    FROM submissions
    JOIN users ON submissions.user_id = users.id
  `;
  if (!isProduction) {
    db.all(sql, [], (err, rows) => {
      if (err) console.error(err);
      res.render('admin', { user: req.user, submissions: rows || [] });
    });
  } else {
    db.query(sql, [], (err, result) => {
      if (err) console.error(err);
      res.render('admin', { user: req.user, submissions: result.rows || [] });
    });
  }
});

module.exports = router;
