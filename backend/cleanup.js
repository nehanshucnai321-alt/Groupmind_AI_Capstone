import { dbRun, dbAll } from './db.js';

/**
 * Database Cleanup Script
 * Safely removes all debate-related data while preserving user accounts
 * Usage: node cleanup.js
 */

export const cleanupDebateData = async () => {
  try {
    console.log('🧹 Starting database cleanup...');

    // Delete in order of foreign key dependencies
    const tables = [
      'message_votes',
      'debate_scores',
      'messages',
      'debate_participants',
      'debates'
    ];

    for (const table of tables) {
      await new Promise((resolve, reject) => {
        dbRun(`DELETE FROM ${table}`, [], (err) => {
          if (err) reject(err);
          console.log(`✅ Cleared ${table}`);
          resolve();
        });
      });
    }

    console.log('✅ Database cleanup completed successfully!');
    return { success: true, message: 'All debate data cleared' };
  } catch (error) {
    console.error('❌ Cleanup error:', error);
    throw error;
  }
};

// Run cleanup if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  cleanupDebateData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

export default cleanupDebateData;
