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

// Load JSON data from files
const jsonsDir = path.join(__dirname, '../../scripts/jsons');
if (!fs.existsSync(jsonsDir)) {
  throw new Error(`JSON files directory not found: ${jsonsDir}. Please create it and add the required JSON files.`);
}

const loadJsonFile = (fileName: string) => {
  const filePath = path.join(jsonsDir, fileName);
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    throw new Error(`Error loading or parsing ${fileName}: ${error}`);
  }
};

// Create database connection
const db = new sqlite3.Database(dbPath);

console.log('Seeding FGO Analytics database with sample data...');

// Wipe all existing data from tables before seeding
db.serialize(() => {
  db.run('DELETE FROM servant_traits');
  db.run('DELETE FROM craft_essence_traits');
  db.run('DELETE FROM skill_traits');
  db.run('DELETE FROM noble_phantasm_traits');
  db.run('DELETE FROM append_skill_servants');
  db.run('DELETE FROM command_cards');
  db.run('DELETE FROM skills');
  db.run('DELETE FROM append_skills');
  db.run('DELETE FROM noble_phantasms');
  db.run('DELETE FROM servants');
  db.run('DELETE FROM craft_essences');
  db.run('DELETE FROM traits');
  db.run('VACUUM');
});

const traits = loadJsonFile('traits.json') as any[];

const craftEssences = [
  {
    external_id: 1,
    name_en: 'Limited/Zero Over',
    name_jp: 'リミテッド/ゼロオーバー',
    description_en: 'Increases Buster performance by 25%',
    description_jp: 'バスター性能を25%アップ',
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/FF6B6B/FFFFFF?text=L/ZO',
    portrait_url: 'https://via.placeholder.com/300x400/FF6B6B/FFFFFF?text=L/ZO+Portrait'
  },
  {
    external_id: 2,
    name_en: 'Imaginary Around',
    name_jp: 'イマジナリーアラウンド',
    description_en: 'Increases Quick performance by 25%',
    description_jp: 'クイック性能を25%アップ',
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/4ECDC4/FFFFFF?text=IA',
    portrait_url: 'https://via.placeholder.com/300x400/4ECDC4/FFFFFF?text=IA+Portrait'
  },
  {
    external_id: 3,
    name_en: 'Formal Craft',
    name_jp: 'フォーマルクラフト',
    description_en: 'Increases Arts performance by 25%',
    description_jp: 'アーツ性能を25%アップ',
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/45B7D1/FFFFFF?text=FC',
    portrait_url: 'https://via.placeholder.com/300x400/45B7D1/FFFFFF?text=FC+Portrait'
  }
];

const servants = loadJsonFile('servants.json') as any[];

const skills = loadJsonFile('skills.json') as any[];

const appendSkills = [
  // Append skill 1
  {
    name_en: 'Extra Attack Finesse Improvement',
    name_jp: '追撃技巧向上',
    description_en: 'Increases own Extra Attack performance (30%-50%).',
    description_jp: 'EXカード性能アップ(30〜50%)',
    position: '1',
    icon_url: '/media/icons/skill/damage_up.webp'
  },
  // Append skill 2
  {
    name_en: 'Mana Loading',
    name_jp: '魔力装填',
    description_en: 'Starts battle with NP gauge charged (10%-20%).',
    description_jp: 'NPをチャージ(10〜20%)',
    position: '2',
    icon_url: '/media/icons/skill/np_start.webp'
  },
  // Append skill 4
  {
    name_en: 'Special Attack Finesse Improvement',
    name_jp: '特撃技巧向上',
    description_en: 'Increases own critical damage (20%-30%).',
    description_jp: 'クリティカル威力アップ(20〜30%)',
    position: '4',
    icon_url: '/media/icons/skill/critical_damage_up.webp'
  },
  // Append skill 5
  {
    name_en: 'Skill Reloading',
    name_jp: 'スキル再装填',
    description_en: 'Reduces activated skill cooldown by 1 for (1-3) times. (Only once per skill)',
    description_jp: 'スキル使用後に、使用スキルのCT1短縮<各スキル1回>(1〜3回)',
    position: '5',
    icon_url: '/media/icons/skill/skill_cooldown_down.webp'
  },
  // Append skill 3 (Rider)
  {
    name_en: 'Anti-Rider Attack Damage Aptitude',
    name_jp: '対騎攻撃適性',
    description_en: 'Increases own attack against Rider enemies (20%-30%).',
    description_jp: 'ライダーに対する攻撃力アップ(20〜30%)',
    position: '3',
    icon_url: '/media/icons/skill/attack_up_rider.png'
  }
]

const noblePhantasms = loadJsonFile('noble_phantasms.json') as any[];

const servantTraits = loadJsonFile('servants_traits.json') as any[];

const servantAppendSkills = [
  // Artoria Pendragon
  {
    servant_external_id: 2,
    append_skills: [
      {
        name_en: 'Extra Attack Finesse Improvement',
        level: 10,
      },
      {
        name_en: 'Mana Loading',
        level: 0,
      },
      {
        name_en: 'Special Attack Finesse Improvement',
        level: 0,
      },
      {
        name_en: 'Skill Reloading',
        level: 0,
      },
      {
        name_en: 'Anti-Rider Attack Damage Aptitude',
        level: 10,
      }
    ]
  },
];

const skillTraits = [
  // Charisma trait
  { skill_name: 'Charisma B', trait_names: ['King'] },
  // Mana Burst trait
  { skill_name: 'Mana Burst', trait_names: ['Magic Resistance'] }
];

// Noble phantasm-trait relationships
const noblePhantasmTraits = loadJsonFile('noble_phantasms_traits.json') as any[];

db.serialize(() => {
  // Insert traits
  console.log('Inserting traits...');
  const traitStmt = db.prepare('INSERT OR IGNORE INTO traits (name_en, name_jp, description_en, description_jp, type, target) VALUES (?, ?, ?, ?, ?, ?)');

  traits.forEach(trait => {
    traitStmt.run(
      trait.name_en,
      trait.name_jp,
      trait.description_en,
      trait.description_jp,
      trait.type,
      trait.target
    );
  });
  traitStmt.finalize();

  // Insert craft essences
  console.log('Inserting craft essences...');
  const ceStmt = db.prepare('INSERT OR IGNORE INTO craft_essences (external_id, name_en, name_jp, description_en, description_jp, rarity, level, icon_url, portrait_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');

  craftEssences.forEach(ce => {
    ceStmt.run(
      ce.external_id,
      ce.name_en,
      ce.name_jp,
      ce.description_en,
      ce.description_jp,
      ce.rarity,
      ce.level,
      ce.icon_url,
      ce.portrait_url
    );
  });
  ceStmt.finalize();

  // Insert append skills
  console.log('Inserting append skills...');
  const asStmt = db.prepare('INSERT OR IGNORE INTO append_skills (name_en, name_jp, description_en, description_jp, position, icon_url) VALUES (?, ?, ?, ?, ?, ?)');

  appendSkills.forEach(as => {
    asStmt.run(
      as.name_en,
      as.name_jp,
      as.description_en,
      as.description_jp,
      as.position,
      as.icon_url
    );
  });
  asStmt.finalize();

  // Insert servants
  console.log('Inserting servants...');
  const servantStmt = db.prepare('INSERT OR IGNORE INTO servants (external_id, name_en, name_jp, class, rarity, bond_level, bond_exp, bond_craft_essence, level, icon_url, portrait_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

  servants.forEach(servant => {
    servantStmt.run(
      servant.external_id,
      servant.name_en,
      servant.name_jp,
      servant.class,
      servant.rarity,
      servant.bond_level,
      servant.bond_exp,
      servant.bond_craft_essence,
      servant.level,
      servant.icon_url,
      servant.portrait_url
    );
  });
  servantStmt.finalize();

  // Wait for servants to be inserted before proceeding with skills and NPs
  db.run("SELECT 1", () => {
    // Insert skills
    console.log('Inserting skills...');
    const skillPromises: Promise<void>[] = [];

    skills.forEach(skill => {
      const promise = new Promise<void>((resolve) => {
        // Get servant ID
        db.get('SELECT id FROM servants WHERE external_id = ?', [skill.servant_external_id], (err: any, servant: any) => {
          if (err || !servant) {
            console.error(`Error finding servant with external ID - ${skill.servant_external_id}:`, err);
            resolve();
            return;
          }

          db.run(
            'INSERT OR IGNORE INTO skills (servant_id, name_en, name_jp, description_en, description_jp, position, cooldown, level, upgrade, icon_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              servant.id,
              skill.name_en,
              skill.name_jp,
              skill.description_en,
              skill.description_jp,
              skill.position,
              skill.cooldown,
              skill.level,
              skill.upgrade,
              skill.icon_url
            ],
            (err: any) => {
              if (err) {
                console.error(`Error inserting skill ${skill.name_en}:`, err);
              }
              resolve();
            }
          );
        });
      });
      skillPromises.push(promise);
    });

    // Insert noble phantasms
    console.log('Inserting noble phantasms...');
    const npPromises: Promise<void>[] = [];

    noblePhantasms.forEach(np => {
      const promise = new Promise<void>((resolve) => {
        // Get servant ID
        db.get('SELECT id FROM servants WHERE external_id = ?', [np.servant_external_id], (err: any, servant: any) => {
          if (err || !servant) {
            console.error(`Error finding servant with external ID - ${np.servant_external_id}:`, err);
            resolve();
            return;
          }

          db.run(
            'INSERT OR IGNORE INTO noble_phantasms (servant_id, name_en, name_jp, description_en, description_jp, level, upgrade) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              servant.id,
              np.name_en,
              np.name_jp,
              np.description_en,
              np.description_jp,
              np.level,
              np.upgrade
            ],
            (err: any) => {
              if (err) {
                console.error(`Error inserting noble phantasm ${np.name_en}:`, err);
              }
              resolve();
            }
          );
        });
      });
      npPromises.push(promise);
    });

    // Wait for skills and NPs to be inserted before proceeding with relationships
    Promise.all([...skillPromises, ...npPromises]).then(() => {
      // Insert servant-trait relationships
      console.log('Inserting servant-trait relationships...');
      const servantTraitPromises: Promise<void>[] = [];

      servantTraits.forEach(relationship => {
        const promise = new Promise<void>((resolve) => {
          // Get servant ID
          db.get('SELECT id FROM servants WHERE external_id = ?', [relationship.servant_external_id], (err: any, servant: any) => {
            if (err || !servant) {
              console.error(`Error finding servant with external ID - ${relationship.servant_external_id}:`, err);
              resolve();
              return;
            }

            // Get trait IDs and insert relationships
            const traitPromises = relationship.trait_names.map((traitName: string) =>
              new Promise<void>((traitResolve) => {
                db.get('SELECT id FROM traits WHERE name_en = ?', [traitName], (err: any, trait: any) => {
                  if (err || !trait) {
                    console.error(`Error finding trait ${traitName}:`, err);
                    traitResolve();
                    return;
                  }

                  db.run('INSERT OR IGNORE INTO servant_traits (servant_id, trait_id) VALUES (?, ?)',
                    [servant.id, trait.id], (err: any) => {
                      if (err) {
                        console.error(`Error inserting servant-trait relationship:`, err);
                      }
                      traitResolve();
                    });
                });
              })
            );

            Promise.all(traitPromises).then(() => resolve());
          });
        });
        servantTraitPromises.push(promise);
      });

      // Insert skill-trait relationships
      console.log('Inserting skill-trait relationships...');
      const skillTraitPromises: Promise<void>[] = [];

      skillTraits.forEach(relationship => {
        const promise = new Promise<void>((resolve) => {
          // Get skill ID
          db.get('SELECT id FROM skills WHERE name_en = ?', [relationship.skill_name], (err: any, skill: any) => {
            if (err || !skill) {
              console.error(`Error finding skill ${relationship.skill_name}:`, err);
              resolve();
              return;
            }

            // Get trait IDs and insert relationships
            const traitPromises = relationship.trait_names.map(traitName =>
              new Promise<void>((traitResolve) => {
                db.get('SELECT id FROM traits WHERE name_en = ?', [traitName], (err: any, trait: any) => {
                  if (err || !trait) {
                    console.error(`Error finding trait ${traitName}:`, err);
                    traitResolve();
                    return;
                  }

                  db.run('INSERT OR IGNORE INTO skill_traits (skill_id, trait_id) VALUES (?, ?)',
                    [skill.id, trait.id], (err: any) => {
                      if (err) {
                        console.error(`Error inserting skill-trait relationship:`, err);
                      }
                      traitResolve();
                    });
                });
              })
            );

            Promise.all(traitPromises).then(() => resolve());
          });
        });
        skillTraitPromises.push(promise);
      });

      // Insert noble phantasm-trait relationships
      console.log('Inserting noble phantasm-trait relationships...');
      const npTraitPromises: Promise<void>[] = [];

      noblePhantasmTraits.forEach(relationship => {
        const promise = new Promise<void>((resolve) => {
          // Get noble phantasm ID
          db.get('SELECT id FROM noble_phantasms WHERE name_en = ?', [relationship.noble_phantasm_name], (err: any, np: any) => {
            if (err || !np) {
              console.error(`Error finding noble phantasm ${relationship.noble_phantasm_name}:`, err);
              resolve();
              return;
            }

            // Get trait IDs and insert relationships
            const traitPromises = relationship.trait_names.map((traitName: string) =>
              new Promise<void>((traitResolve) => {
                db.get('SELECT id FROM traits WHERE name_en = ?', [traitName], (err: any, trait: any) => {
                  if (err || !trait) {
                    console.error(`Error finding trait ${traitName}:`, err);
                    traitResolve();
                    return;
                  }

                  db.run('INSERT OR IGNORE INTO noble_phantasm_traits (noble_phantasm_id, trait_id) VALUES (?, ?)',
                    [np.id, trait.id], (err: any) => {
                      if (err) {
                        console.error(`Error inserting noble phantasm-trait relationship:`, err);
                      }
                      traitResolve();
                    });
                });
              })
            );

            Promise.all(traitPromises).then(() => resolve());
          });
        });

        npTraitPromises.push(promise);
      });

      // Insert append_skill-servant relationshipsreturn new Promise
      console.log('Inserting append_skill-servant relationships...');
      const appendSkillServantPromises: Promise<void>[] = [];

      servantAppendSkills.forEach(relationship => {
        const promise = new Promise<void>((resolve) => {
          db.get('SELECT id FROM servants WHERE external_id = ?', [relationship.servant_external_id], (err: any, servant: any) => {
            if (err || !servant) {
              console.error(`Error finding servant with external ID - ${relationship.servant_external_id}:`, err);
              resolve();
              return;
            }

            // Get append_skills IDs and insert relationships
            const appendSkillPromises = relationship.append_skills.map(skill =>
              new Promise<void>((appendSkillResolve) => {
                db.get('SELECT id FROM append_skills WHERE name_en = ?', [skill.name_en], (err: any, append_skill: any) => {
                  if (err || !append_skill) {
                    console.error(`Error finding append_skills ${skill.name_en}:`, err);
                    appendSkillResolve();
                    return;
                  }

                  db.run('INSERT OR IGNORE INTO append_skill_servants (servant_id, append_skill_id, level) VALUES (?, ?, ?)',
                    [servant.id, append_skill.id, skill.level], (err: any) => {
                      if (err) {
                        console.error(`Error inserting append_skill-servant relationship:`, err);
                      }
                      appendSkillResolve();
                    });
                });
              })
            );

            Promise.all(appendSkillPromises).then(() => resolve());
          })
        });

        appendSkillServantPromises.push(promise);
      });

      // Wait for all relationships to be inserted
      Promise.all([...servantTraitPromises, ...skillTraitPromises, ...npTraitPromises, ...appendSkillServantPromises]).then(() => {
        // Close database connection
        db.close((err) => {
          if (err) {
            console.error('Error closing database:', err);
          } else {
            console.log('✅ Database seeding completed successfully!');
            console.log(`📊 Inserted ${traits.length} traits`);
            console.log(`🃏 Inserted ${craftEssences.length} craft essences`);
            console.log(`⚔️  Inserted ${servants.length} servants`);
            console.log(`✨ Inserted ${skills.length} skills`);
            console.log(`🔥 Inserted ${noblePhantasms.length} noble phantasms`);
            console.log('🔗 Created servant-trait relationships');
            console.log('🔗 Created skill-trait relationships');
            console.log('🔗 Created noble phantasm-trait relationships');
            console.log('🔗 Created append_skill-servant relationships');
          }
        });
      });
    });
  });
});