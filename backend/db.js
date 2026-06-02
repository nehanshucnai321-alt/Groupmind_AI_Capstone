import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DATABASE_URL || path.join(__dirname, 'groupmind.db');

// Sqlite database connection
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('❌ Database connection error:', err.message);
    process.exit(1);
  }
  console.log('✅ Connected to SQLite database at', DB_PATH);
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

/**
 * Initialize database schema
 * Creates tables for users, debates, messages, and scores
 */
export const initializeDatabase = async () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table with password hashing
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT DEFAULT 'user' CHECK(role IN ('user', 'premium', 'moderator', 'admin')),
          tier TEXT DEFAULT 'free' CHECK(tier IN ('free', 'premium')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_login DATETIME,
          is_active BOOLEAN DEFAULT 1
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Users table initialized');
      });

      // Debates table
      db.run(`
        CREATE TABLE IF NOT EXISTS debates (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT,
          topic TEXT,
          created_by_id INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          started_at DATETIME,
          ended_at DATETIME,
          duration_minutes INTEGER DEFAULT 5,
          status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'active', 'completed')),
          debater_a_id INTEGER,
          debater_b_id INTEGER,
          winner_id INTEGER,
          FOREIGN KEY (created_by_id) REFERENCES users(id),
          FOREIGN KEY (debater_a_id) REFERENCES users(id),
          FOREIGN KEY (debater_b_id) REFERENCES users(id),
          FOREIGN KEY (winner_id) REFERENCES users(id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Debates table initialized');
      });

      // Messages/Arguments table
      db.run(`
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          debate_id TEXT NOT NULL,
          user_id INTEGER NOT NULL,
          message_text TEXT NOT NULL,
          argument_type TEXT DEFAULT 'text' CHECK(argument_type IN ('text', 'audio', 'hybrid')),
          transcription TEXT,
          votes_count INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          parent_message_id TEXT,
          FOREIGN KEY (debate_id) REFERENCES debates(id),
          FOREIGN KEY (user_id) REFERENCES users(id),
          FOREIGN KEY (parent_message_id) REFERENCES messages(id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Messages table initialized');
      });

      // Debate Scores table
      db.run(`
        CREATE TABLE IF NOT EXISTS debate_scores (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          debate_id TEXT NOT NULL,
          message_id TEXT NOT NULL,
          user_id INTEGER NOT NULL,
          logic_score REAL DEFAULT 0,
          evidence_score REAL DEFAULT 0,
          tone_score REAL DEFAULT 0,
          persuasiveness_score REAL DEFAULT 0,
          overall_score REAL DEFAULT 0,
          ai_feedback TEXT,
          scored_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (debate_id) REFERENCES debates(id),
          FOREIGN KEY (message_id) REFERENCES messages(id),
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE(debate_id, message_id, user_id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Debate Scores table initialized');
      });

      // User Statistics table
      db.run(`
        CREATE TABLE IF NOT EXISTS user_stats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL UNIQUE,
          total_debates INTEGER DEFAULT 0,
          debates_won INTEGER DEFAULT 0,
          total_points INTEGER DEFAULT 0,
          average_score REAL DEFAULT 0,
          longest_argument_chars INTEGER DEFAULT 0,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ User Stats table initialized');
      });

      // Debate Participants table (for tracking who joined)
      db.run(`
        CREATE TABLE IF NOT EXISTS debate_participants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          debate_id TEXT NOT NULL,
          user_id INTEGER NOT NULL,
          role TEXT CHECK(role IN ('debater_A', 'debater_B', 'spectator', 'creator')),
          joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (debate_id) REFERENCES debates(id),
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE(debate_id, user_id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Debate Participants table initialized');
      });

      // Message Votes table (for tracking user votes)
      db.run(`
        CREATE TABLE IF NOT EXISTS message_votes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          message_id TEXT NOT NULL,
          user_id INTEGER NOT NULL,
          vote_value INTEGER CHECK(vote_value IN (-1, 1)),
          voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (message_id) REFERENCES messages(id),
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE(message_id, user_id)
        )
      `, (err) => {
        if (err) reject(err);
        console.log('✅ Message Votes table initialized');
      });

      // Create indexes for better query performance
      db.run('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
      db.run('CREATE INDEX IF NOT EXISTS idx_debates_created_by ON debates(created_by_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_debates_status ON debates(status)');
      db.run('CREATE INDEX IF NOT EXISTS idx_messages_debate ON messages(debate_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_scores_debate ON debate_scores(debate_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_participants_debate ON debate_participants(debate_id)', () => {
        console.log('✅ Database indexes created');
        resolve();
      });
    });
  });
};

/**
 * Execute a database query (non-blocking)
 */
export const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

/**
 * Fetch a single row
 */
export const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

/**
 * Fetch all matching rows
 */
export const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

/**
 * Close database connection
 */
export const closeDatabase = () => {
  db.close((err) => {
    if (err) console.error('Database close error:', err.message);
    else console.log('✅ Database connection closed');
  });
};

export default db;
