const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { Client } = require('pg');

// Determine environment
//const isProduction = process.env.NODE_ENV === 'production';
const isProduction = !!process.env.DATABASE_URL;

// Initialize database connection based on environment
let db;
if (isProduction) {
  // PostgreSQL client for production (Render)
  db = new Client({
    connectionString: process.env.DATABASE_URL,   // Use DATABASE_URL env var on Render:contentReference[oaicite:0]{index=0}
    ssl: { rejectUnauthorized: false }            // Allow SSL (needed for some hosted PG)
  });
} else {
  // SQLite database for development (stored in file)
  const dbPath = path.join(__dirname, 'db.sqlite');
  db = new sqlite3.Database(dbPath);
}

// Function to initialize the database tables if not present
async function initDB() {
  if (isProduction) {
    // Connect to PostgreSQL and create tables
    await db.connect();
    await db.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100),
      email VARCHAR(100) UNIQUE,
      password VARCHAR(100),
      is_admin BOOLEAN DEFAULT FALSE
    );`);
    await db.query(`CREATE TABLE IF NOT EXISTS submissions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      q1 TEXT, q2 TEXT, q3 TEXT, q4 TEXT, q5 TEXT,
      q6 TEXT, q7 TEXT, q8 TEXT, q9 TEXT, q10 TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`);
  } else {
    // Create tables in SQLite if not exists
    db.serialize(() => {
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        email TEXT UNIQUE,
        password TEXT,
        is_admin INTEGER DEFAULT 0
      );`);
      db.run(`CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        q1 TEXT, q2 TEXT, q3 TEXT, q4 TEXT, q5 TEXT,
        q6 TEXT, q7 TEXT, q8 TEXT, q9 TEXT, q10 TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );`);
    });
  }
}

module.exports = { db, isProduction, initDB };
