#!/usr/bin/env node
/**
 * Database Reset Script - Clears all debate data for testing
 * Preserves user accounts but deletes all debates, messages, votes, and scores
 */

import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'groupmind.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Failed to open database:', err);
    process.exit(1);
  }
});

const resetDatabase = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Disable foreign keys temporarily for cleanup
      db.run('PRAGMA foreign_keys = OFF', (err) => {
        if (err) reject(err);
      });

      // Delete all data in reverse dependency order
      const tables = [
        'message_votes',      // Depends on messages
        'debate_scores',      // Depends on debates
        'messages',           // Depends on debates
        'debate_participants', // Depends on debates
        'debates'             // Independent
      ];

      tables.forEach(table => {
        db.run(`DELETE FROM ${table}`, (err) => {
          if (err) {
            console.error(`❌ Error clearing ${table}:`, err);
            reject(err);
          } else {
            console.log(`✅ Cleared ${table}`);
          }
        });
      });

      // Re-enable foreign keys
      db.run('PRAGMA foreign_keys = ON', (err) => {
        if (err) reject(err);
        console.log('\n🗄️  Database reset complete!');
        console.log('✓ All debates, messages, votes, and scores deleted');
        console.log('✓ User accounts preserved');
        resolve();
      });
    });
  });
};

resetDatabase()
  .then(() => {
    db.close();
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Reset failed:', err);
    db.close();
    process.exit(1);
  });
