import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = path.join(__dirname, '../../database/fgo_analytics.db');
const dbDir = path.dirname(dbPath);

// Ensure database directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
  console.log(`✅ Created database directory: ${dbDir}`);
}

console.log(`📁 Database path: ${dbPath}`);

// Create database connection
const db = new sqlite3.Database(dbPath);

console.log('Setting up FGO Analytics database...');

// Create tables
db.serialize(() => {
  db.run('PRAGMA foreign_keys = OFF');
  db.run('DROP TABLE IF EXISTS servant_traits');
  db.run('DROP TABLE IF EXISTS craft_essence_traits');
  db.run('DROP TABLE IF EXISTS skill_traits');
  db.run('DROP TABLE IF EXISTS noble_phantasm_traits');
  db.run('DROP TABLE IF EXISTS append_skill_servants');
  db.run('DROP TABLE IF EXISTS command_cards');
  db.run('DROP TABLE IF EXISTS skills');
  db.run('DROP TABLE IF EXISTS append_skills');
  db.run('DROP TABLE IF EXISTS noble_phantasms');
  db.run('DROP TABLE IF EXISTS servants');
  db.run('DROP TABLE IF EXISTS craft_essences');
  db.run('DROP TABLE IF EXISTS traits');
  db.run('PRAGMA foreign_keys = ON');

  // Traits table
  db.run(`
    CREATE TABLE IF NOT EXISTS traits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL UNIQUE,
      name_jp TEXT UNIQUE,
      name_jp_furigana JSON,
      description_en TEXT,
      description_jp TEXT,
      description_jp_furigana JSON,
      type TEXT NOT NULL DEFAULT 'NEUTRAL',
      target TEXT NOT NULL DEFAULT 'SELF',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(name_en, type, target)
    )
  `, (err) => {
    if (err) {
      console.error('Error creating traits table:', err);
    } else {
      console.log('✅ Traits table created successfully');
    }
  });

  // Craft Essences table
  db.run(`
    CREATE TABLE IF NOT EXISTS craft_essences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_id INTEGER NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_jp TEXT,
      name_jp_furigana JSON,
      description_en TEXT,
      description_jp TEXT,
      description_jp_furigana JSON,
      rarity INTEGER NOT NULL,
      level INTEGER DEFAULT 1,
      icon_url TEXT,
      portrait_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('Error creating craft_essences table:', err);
    } else {
      console.log('✅ Craft Essences table created successfully');
    }
  });

  // Servants table
  db.run(`
    CREATE TABLE IF NOT EXISTS servants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_id INTEGER NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_jp TEXT,
      name_jp_furigana JSON,
      class TEXT NOT NULL,
      is_grand BOOLEAN DEFAULT 0,
      rarity INTEGER NOT NULL,
      bond_level INTEGER DEFAULT 0,
      bond_exp INTEGER DEFAULT 0,
      bond_craft_essence INTEGER,
      level INTEGER DEFAULT 1,
      icon_url TEXT,
      portrait_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (bond_craft_essence) REFERENCES craft_essences(id) ON DELETE SET DEFAULT ON UPDATE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating servants table:', err);
    } else {
      console.log('✅ Servants table created successfully');
    }
  });

  // Skills table
  db.run(`
    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      servant_id INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_jp TEXT,
      name_jp_furigana JSON,
      description_en TEXT,
      description_jp TEXT,
      description_jp_furigana JSON,
      position INTEGER,
      cooldown INTEGER,
      level INTEGER DEFAULT 1,
      upgrade INTEGER DEFAULT 0,
      icon_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (servant_id) REFERENCES servants(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating skills table:', err);
    } else {
      console.log('✅ Skills table created successfully');
    }
  });

  // Append skills table
  db.run(`
    CREATE TABLE IF NOT EXISTS append_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL,
      name_jp TEXT,
      name_jp_furigana JSON,
      description_en TEXT,
      description_jp TEXT,
      description_jp_furigana JSON,
      position INTEGER,
      icon_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('Error creating append skills table:', err);
    } else {
      console.log('✅ Append skills table created successfully');
    }
  });

  // Noble Phantasms table
  db.run(`
    CREATE TABLE IF NOT EXISTS noble_phantasms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      servant_id INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_jp TEXT,
      name_jp_furigana JSON,
      description_en TEXT,
      description_jp TEXT,
      description_jp_furigana JSON,
      level INTEGER DEFAULT 1,
      upgrade INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (servant_id) REFERENCES servants(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating noble_phantasms table:', err);
    } else {
      console.log('✅ Noble Phantasms table created successfully');
    }
  });

  // Command Cards table
  db.run(`
    CREATE TABLE IF NOT EXISTS command_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      servant_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      level INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (servant_id) REFERENCES servants(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating command_cards table:', err);
    } else {
      console.log('✅ Command cards table created successfully');
    }
  });


  // ServantTraits junction table
  db.run(`
    CREATE TABLE IF NOT EXISTS servant_traits (
      servant_id INTEGER NOT NULL,
      trait_id INTEGER NOT NULL,
      applies_to TEXT,
      PRIMARY KEY (servant_id, trait_id),
      FOREIGN KEY (servant_id) REFERENCES servants(id) ON DELETE CASCADE,
      FOREIGN KEY (trait_id) REFERENCES traits(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating servant_traits table:', err);
    } else {
      console.log('✅ ServantTraits junction table created successfully');
    }
  });

  // CraftEssenceTraits junction table
  db.run(`
    CREATE TABLE IF NOT EXISTS craft_essence_traits (
      craft_essence_id INTEGER NOT NULL,
      trait_id INTEGER NOT NULL,
      PRIMARY KEY (craft_essence_id, trait_id),
      FOREIGN KEY (craft_essence_id) REFERENCES craft_essences(id) ON DELETE CASCADE,
      FOREIGN KEY (trait_id) REFERENCES traits(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating craft_essence_traits table:', err);
    } else {
      console.log('✅ CraftEssenceTraits junction table created successfully');
    }
  });

  // SkillTraits junction table
  db.run(`
    CREATE TABLE IF NOT EXISTS skill_traits (
      skill_id INTEGER NOT NULL,
      trait_id INTEGER NOT NULL,
      PRIMARY KEY (skill_id, trait_id),
      FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
      FOREIGN KEY (trait_id) REFERENCES traits(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating skill_traits table:', err);
    } else {
      console.log('✅ SkillTraits junction table created successfully');
    }
  });

  // NoblePhantasmTraits junction table
  db.run(`
    CREATE TABLE IF NOT EXISTS noble_phantasm_traits (
      noble_phantasm_id INTEGER NOT NULL,
      trait_id INTEGER NOT NULL,
      PRIMARY KEY (noble_phantasm_id, trait_id),
      FOREIGN KEY (noble_phantasm_id) REFERENCES noble_phantasms(id) ON DELETE CASCADE,
      FOREIGN KEY (trait_id) REFERENCES traits(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating noble_phantasm_traits table:', err);
    } else {
      console.log('✅ NoblePhantasmTraits junction table created successfully');
    }
  });

  // AppendSkillServants junction table
  db.run(`
    CREATE TABLE IF NOT EXISTS append_skill_servants (
      servant_id INTEGER NOT NULL,
      append_skill_id INTEGER NOT NULL,
      level INTEGER DEFAULT 0,
      PRIMARY KEY (servant_id, append_skill_id),
      FOREIGN KEY (servant_id) REFERENCES servants(id) ON DELETE CASCADE,
      FOREIGN KEY (append_skill_id) REFERENCES append_skills(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error creating skill_traits table:', err);
    } else {
      console.log('✅ SkillTraits junction table created successfully');
    }
  });


  // Create indexes for better performance
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_servants_class ON servants(class)
  `, (err) => {
    if (err) {
      console.error('Error creating class index:', err);
    } else {
      console.log('✅ Class index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_servants_rarity ON servants(rarity)
  `, (err) => {
    if (err) {
      console.error('Error creating rarity index:', err);
    } else {
      console.log('✅ Rarity index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_servant_traits_servant_id ON servant_traits(servant_id)
  `, (err) => {
    if (err) {
      console.error('Error creating servant_traits index:', err);
    } else {
      console.log('✅ ServantTraits index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_servants_bond_craft_essence ON servants(bond_craft_essence)
  `, (err) => {
    if (err) {
      console.error('Error creating servants bond_craft_essence index:', err);
    } else {
      console.log('✅ Servants bond_craft_essence index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_craft_essence_traits_craft_essence_id ON craft_essence_traits(craft_essence_id)
  `, (err) => {
    if (err) {
      console.error('Error creating craft_essence_traits index:', err);
    } else {
      console.log('✅ CraftEssenceTraits index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_skills_servant_id ON skills(servant_id)
  `, (err) => {
    if (err) {
      console.error('Error creating skills index:', err);
    } else {
      console.log('✅ Skills index created successfully');
    }
  });

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_noble_phantasms_servant_id ON noble_phantasms(servant_id)
  `, (err) => {
    if (err) {
      console.error('Error creating noble_phantasms index:', err);
    } else {
      console.log('✅ Noble Phantasms index created successfully');
    }
  });
});

// Close database connection
db.close((err) => {
  if (err) {
    console.error('Error closing database:', err);
  } else {
    console.log('✅ Database setup completed successfully!');
  }
});
