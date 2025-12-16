import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { config } from 'dotenv';

config({ path: '.env.local' });
const dbPath = process.env.DB_PATH || path.join(__dirname, '../../../database/fgo_analytics.db');
const dbDir = path.dirname(dbPath);

// Ensure database directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
  console.log(`✅ Created database directory: ${dbDir}`);
}

// Create and configure database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('✅ Connected to FGO Analytics database');

    // Enable foreign keys
    db.run('PRAGMA foreign_keys = ON');

    // Enable WAL mode for better performance
    db.run('PRAGMA journal_mode = WAL');
  }
});

// Handle database errors
db.on('error', (err) => {
  console.error('Database error:', err);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🔄 Closing database connection...');
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err);
    } else {
      console.log('✅ Database connection closed');
    }
    process.exit(0);
  });
});

export default db;
