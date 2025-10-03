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

// Sample traits data (with English and Japanese)
const traits = [
  // NP Type
  {
    name_en: 'Arts',
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Buster',
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Quick',
    type: 'NEUTRAL',
    target: 'SELF'
  },

  // NP Target
  {
    name_en: 'Anti-Army',
    name_jp: '対軍宝具',
    name_jp_furigana: [
      { kanji: '対', reading: 'たい' },
      { kanji: '軍', reading: 'ぐん' },
      { kanji: '宝', reading: 'ほう' },
      { kanji: '具', reading: 'ぐ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Anti-Fortress',
    name_jp: '対城宝具',
    name_jp_furigana: [
      { kanji: '対', reading: 'たい' },
      { kanji: '城', reading: 'じょう' },
      { kanji: '宝', reading: 'ほう' },
      { kanji: '具', reading: 'ぐ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Anti-Personnel',
    name_jp: '対人宝具',
    name_jp_furigana: [
      { kanji: '対', reading: 'たい' },
      { kanji: '人', reading: 'じん' },
      { kanji: '宝', reading: 'ほう' },
      { kanji: '具', reading: 'ぐ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },


  // Alignment
  {
    name_en: 'Lawful',
    name_jp: '秩序',
    name_jp_furigana: [
      { kanji: '秩', reading: 'ちつ' },
      { kanji: '序', reading: 'じょ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },
  {
    name_en: 'Neutral',
    name_jp: '中立',
    name_jp_furigana: [
      { kanji: '中', reading: 'ちゅう' },
      { kanji: '立', reading: 'りつ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },
  {
    name_en: 'Chaotic',
    name_jp: '混沌',
    name_jp_furigana: [
      { kanji: '混', reading: 'こん' },
      { kanji: '沌', reading: 'とん' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },
  {
    name_en: 'Good',
    name_jp: '善',
    name_jp_furigana: [
      { kanji: '善', reading: 'ぜん' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },
  {
    name_en: 'Balanced',
    name_jp: '中庸',
    name_jp_furigana: [
      { kanji: '中', reading: 'ちゅう' },
      { kanji: '庸', reading: 'よう' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },
  {
    name_en: 'Evil',
    name_jp: '悪',
    name_jp_furigana: [
      { kanji: '悪', reading: 'あく' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ALIGNMENT',
    target: 'SELF'
  },


  // Attribute
  {
    name_en: 'Earth',
    name_jp: '地',
    name_jp_furigana: [
      { kanji: '地', reading: 'ち' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ATTRIBUTE',
    target: 'SELF'
  },
  {
    name_en: 'Star',
    name_jp: '星',
    name_jp_furigana: [
      { kanji: '星', reading: 'ほし' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ATTRIBUTE',
    target: 'SELF'
  },
  {
    name_en: 'Sky',
    name_jp: '天',
    name_jp_furigana: [
      { kanji: '天', reading: 'てん' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ATTRIBUTE',
    target: 'SELF'
  },
  {
    name_en: 'Beast',
    name_jp: '獣',
    name_jp_furigana: [
      { kanji: '獣', reading: 'けもの' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ATTRIBUTE',
    target: 'SELF'
  },
  {
    name_en: 'Man',
    name_jp: '人',
    name_jp_furigana: [
      { kanji: '人', reading: 'ひと' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'ATTRIBUTE',
    target: 'SELF'
  },


  // BASIC
  {
    name_en: 'Humanoid',
    name_jp: '人型',
    name_jp_furigana: [
      { kanji: '人', reading: 'ひと' },
      { kanji: '型', reading: 'がた' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Dragon',
    name_jp: '竜',
    name_jp_furigana: [
      { kanji: '竜', reading: 'りゅう' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Undead',
    name_jp: 'アンデッド',
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Demon',
    name_jp: '悪魔',
    name_jp_furigana: [
      { kanji: '悪', reading: 'あく' },
      { kanji: '魔', reading: 'ま' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'King',
    name_jp: '王',
    name_jp_furigana: [
      { kanji: '王', reading: 'おう' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Riding',
    name_jp: '騎乗',
    name_jp_furigana: [
      { kanji: '騎', reading: 'き' },
      { kanji: '乗', reading: 'じょう' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Artoria Face',
    name_jp: 'アルトリア顔',
    name_jp_furigana: [
      { kanji: '顔', reading: 'かお' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Knight of the Round Table',
    name_jp: '円卓の騎士',
    name_jp_furigana: [
      { kanji: '円', reading: 'えん' },
      { kanji: '卓', reading: 'たく' },
      { kanji: '騎', reading: 'き' },
      { kanji: '士', reading: 'し' },
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Costume Owning',
    name_jp: '霊衣を持つ者',
    name_jp_furigana: [
      { kanji: '霊', reading: 'れい' },
      { kanji: '衣', reading: 'い' },
      { kanji: '持', reading: 'も' },
      { kanji: '者', reading: 'もの' },
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Arthur',
    name_jp: 'アーサー',
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Male',
    name_jp: '男性',
    name_jp_furigana: [
      { kanji: '男', reading: 'だん' },
      { kanji: '性', reading: 'せい' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Female',
    name_jp: '女性',
    name_jp_furigana: [
      { kanji: '女', reading: 'じょ' },
      { kanji: '性', reading: 'せい' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Enuma Elish Nullification',
    name_jp: 'エヌマ無効',
    name_jp_furigana: [
      { kanji: '無', reading: 'む' },
      { kanji: '効', reading: 'こう' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'BUFF',
    target: 'SELF'
  },
  {
    name_en: 'Fae',
    name_jp: '妖精',
    name_jp_furigana: [
      { kanji: '妖', reading: 'よう' },
      { kanji: '精', reading: 'せい' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Non-Hominidae',
    name_jp: 'ヒト科以外',
    name_jp_furigana: [
      { kanji: '科', reading: 'か' },
      { kanji: '以', reading: 'い' },
      { kanji: '外', reading: 'がい' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Summer Mode',
    name_jp: '夏',
    name_jp_furigana: [
      { kanji: '夏', reading: 'なつ' }
    ],
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: 'Bunny',
    name_jp: 'バニー',
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: 'NEUTRAL',
    target: 'SELF'
  },
  {
    name_en: "Amazoness",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Animal Characteristics Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Argo-Related",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Artificial Demon",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Automata",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Beautiful Boy",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Caenis",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Child Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Consort Yu",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Defender",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Demi-Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Demon Beast",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Demon God Pillar",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Demonic",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Demonic Beast Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Divine Spirit",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Divinity",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Dragon Slayer",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Earth or Sky",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Existence Outside the Domain",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Fairy Tale Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Fate/stay night Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Feminine Looking",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Genji",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Ghost",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Giant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Goddess Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Greek Mythology Male",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Group Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Hominidae Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Human",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Illya",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Immune to Pigify",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "King",
    name_jp: null,
    name_jp_furigana: null,
    description_en: "A trait categorized by the game for a type of ruler of a country, kingdom or empire regardless of gender.",
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Levitating Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Living Human",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Loved One",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Mechanical",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Moon",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Mount Liang",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Nobunaga",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Non-Animal",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Obstacle Maker",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Oni",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Pseudo-Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Roman",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Saber Class Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Sakura Series",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Serpent",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Servant with Sky Attribute",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Seven Knights Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Shadow Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Shinsengumi",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Shuten Dōji",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Skeleton",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Soldier",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Spaceflight-able Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Summer Mode Servant",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Super Large",
    name_jp: null,
    name_jp_furigana: null,
    description_en: "Super Giant (NA). A trait categorized by the game for a type of taller than Giant trait.",
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Threat to Humanity",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Unknown Gender",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Valkyrie",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Weak to Enuma Elish",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Werebeast",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Wild Beast",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  },
  {
    name_en: "Zombie",
    name_jp: null,
    name_jp_furigana: null,
    description_en: null,
    description_jp: null,
    description_jp_furigana: null,
    type: "NEUTRAL",
    target: "SELF"
  }
];

// Sample craft essences data
const craftEssences = [
  {
    external_id: 1,
    name_en: 'Limited/Zero Over',
    name_jp: 'リミテッド/ゼロオーバー',
    name_jp_furigana: null,
    description_en: 'Increases Buster performance by 25%',
    description_jp: 'バスター性能を25%アップ',
    description_jp_furigana: null,
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/FF6B6B/FFFFFF?text=L/ZO',
    portrait_url: 'https://via.placeholder.com/300x400/FF6B6B/FFFFFF?text=L/ZO+Portrait'
  },
  {
    external_id: 2,
    name_en: 'Imaginary Around',
    name_jp: 'イマジナリーアラウンド',
    name_jp_furigana: null,
    description_en: 'Increases Quick performance by 25%',
    description_jp: 'クイック性能を25%アップ',
    description_jp_furigana: null,
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/4ECDC4/FFFFFF?text=IA',
    portrait_url: 'https://via.placeholder.com/300x400/4ECDC4/FFFFFF?text=IA+Portrait'
  },
  {
    external_id: 3,
    name_en: 'Formal Craft',
    name_jp: 'フォーマルクラフト',
    name_jp_furigana: null,
    description_en: 'Increases Arts performance by 25%',
    description_jp: 'アーツ性能を25%アップ',
    description_jp_furigana: null,
    rarity: 5,
    level: 20,
    icon_url: 'https://via.placeholder.com/100x100/45B7D1/FFFFFF?text=FC',
    portrait_url: 'https://via.placeholder.com/300x400/45B7D1/FFFFFF?text=FC+Portrait'
  }
];

// Sample servants data (with English and Japanese)
const servants = [
  {
    external_id: 284,
    name_en: 'Artoria Caster',
    name_jp: 'アルトリア・キャスター',
    name_jp_furigana: null,
    class: 'CASTER',
    rarity: 5,
    bond_level: 11,
    bond_exp: 274872,
    bond_craft_essence: 1,
    level: 100,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 386,
    name_en: 'Artoria Caster',
    name_jp: 'アルトリア・キャスター',
    name_jp_furigana: null,
    class: 'BERSERKER',
    rarity: 5,
    bond_level: 13,
    bond_exp: 1494963,
    bond_craft_essence: 1,
    level: 100,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 106,
    name_en: 'Jeanne d\'Arc (Alter)',
    name_jp: 'ジャンヌ・ダルク〔オルタ〕',
    name_jp_furigana: null,
    class: 'AVENGER',
    rarity: 5,
    bond_level: 14,
    bond_exp: 1156913,
    bond_craft_essence: 1,
    level: 120,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 309,
    name_en: 'Morgan',
    name_jp: 'モルガン',
    name_jp_furigana: null,
    class: 'BERSERKER',
    rarity: 5,
    bond_level: 15,
    bond_exp: 0,
    bond_craft_essence: 1,
    level: 110,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 440,
    name_en: 'Lilith',
    name_jp: 'リリス',
    name_jp_furigana: null,
    class: 'BERSERKER',
    rarity: 5,
    bond_level: 12,
    bond_exp: 0,
    bond_craft_essence: 1,
    level: 100,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 444,
    name_en: 'U-Olga Marie',
    name_jp: 'Ｕ－オルガマリー',
    name_jp_furigana: null,
    class: 'BEAST',
    rarity: 5,
    bond_level: 15,
    bond_exp: 0,
    bond_craft_essence: 1,
    level: 104,
    icon_url: '',
    portrait_url: ''
  },
  {
    external_id: 1,
    name_en: 'Artoria Pendragon',
    name_jp: 'アルトリア・ペンドラゴン',
    name_jp_furigana: null,
    class: 'SABER',
    rarity: 5,
    bond_level: 9,
    bond_exp: 364487,
    bond_craft_essence: 1,
    level: 100,
    icon_url: '',
    portrait_url: ''
  },
];

// Sample skills data
const skills = [
  // Artoria Pendragon skills
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Magic Resistance A',
    name_jp: '魔術耐性 A',
    name_jp_furigana: [
      { kanji: '魔', reading: 'ま' },
      { kanji: '術', reading: 'じゅつ' },
      { kanji: '耐', reading: 'たい' },
      { kanji: '性', reading: 'せい' }
    ],
    description_en: 'Increases own debuff resistance by 20%.',
    description_jp: '',
    description_jp_furigana: null,
    position: 0,
    cooldown: 0,
    level: 0,
    upgrade: 0,
    icon_url: null
  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Riding B',
    name_jp: '騎乗 B',
    name_jp_furigana: [
      { kanji: '騎', reading: 'き' },
      { kanji: '乗', reading: 'じょう' }
    ],
    description_en: 'Increases own Quick performance by 8%.',
    description_jp: '',
    description_jp_furigana: null,
    position: 0,
    cooldown: 0,
    level: 0,
    upgrade: 0,
    icon_url: null
  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Charisma B',
    name_jp: 'カリスマ B',
    name_jp_furigana: null,
    description_en: 'Increases party\'s attack by 18% for 3 turns',
    description_jp: '味方全体の攻撃力アップ18%',
    description_jp_furigana: [
      { kanji: '味方', reading: 'みかた' },
      { kanji: '全', reading: 'ぜん' },
      { kanji: '体', reading: 'たい' },
      { kanji: '攻', reading: 'こう' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '力', reading: 'りょく' }
    ],
    position: 1,
    cooldown: 10,
    level: 10,
    upgrade: 1,
    icon_url: '/media/icons/skill/attack_up.webp'

  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Mana Burst',
    name_jp: '魔力放出',
    name_jp_furigana: [
      { kanji: '魔', reading: 'ま' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '放', reading: 'ほう' },
      { kanji: '出', reading: 'しゅつ' }
    ],
    description_en: 'Increases own Buster performance for 1 turn',
    description_jp: '自身のバスター性能を1ターンアップ',
    description_jp_furigana: [
      { kanji: '自', reading: 'じ' },
      { kanji: '身', reading: 'しん' },
      { kanji: '性', reading: 'せい' },
      { kanji: '能', reading: 'のう' }
    ],
    position: 2,
    cooldown: 11,
    level: 9,
    icon_url: '/media/icons/skill/buster_up.webp'
  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Mana Burst 2',
    name_jp: '魔力放出',
    name_jp_furigana: [
      { kanji: '魔', reading: 'ま' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '放', reading: 'ほう' },
      { kanji: '出', reading: 'しゅつ' }
    ],
    description_en: 'Increases own Buster performance for 1 turn',
    description_jp: '自身のバスター性能を1ターンアップ',
    description_jp_furigana: [
      { kanji: '自', reading: 'じ' },
      { kanji: '身', reading: 'しん' },
      { kanji: '性', reading: 'せい' },
      { kanji: '能', reading: 'のう' }
    ],
    position: 3,
    cooldown: 12,
    level: 8,
    icon_url: '/media/icons/skill/np_start.webp'
  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Mana Burst 3',
    name_jp: '魔力放出',
    name_jp_furigana: [
      { kanji: '魔', reading: 'ま' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '放', reading: 'ほう' },
      { kanji: '出', reading: 'しゅつ' }
    ],
    description_en: 'Increases own Buster performance for 1 turn',
    description_jp: '自身のバスター性能を1ターンアップ',
    description_jp_furigana: [
      { kanji: '自', reading: 'じ' },
      { kanji: '身', reading: 'しん' },
      { kanji: '性', reading: 'せい' },
      { kanji: '能', reading: 'のう' }
    ],
    position: 3,
    cooldown: 13,
    level: 7,
    icon_url: '/media/icons/skill/buster_up.webp'
  }
];

// Append skills data
const appendSkills = [
  // Append skill 1
  {
    name_en: 'Extra Attack Finesse Improvement',
    name_jp: '追撃技巧向上',
    name_jp_furigana: [
      { kanji: '追', reading: 'つい' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '技', reading: 'ぎ' },
      { kanji: '巧', reading: 'こう' },
      { kanji: '向', reading: 'こう' },
      { kanji: '上', reading: 'じょう' }
    ],
    description_en: 'Increases own Extra Attack performance (30%-50%).',
    description_jp: 'EXカード性能アップ(30〜50%)',
    description_jp_furigana: [
      { kanji: '性', reading: 'せい' },
      { kanji: '能', reading: 'のう' }
    ],
    position: '1',
    icon_url: '/media/icons/skill/damage_up.webp'
  },
  // Append skill 2
  {
    name_en: 'Mana Loading',
    name_jp: '魔力装填',
    name_jp_furigana: [
      { kanji: '魔', reading: 'ま' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '装', reading: 'そう' },
      { kanji: '填', reading: 'てん' }
    ],
    description_en: 'Starts battle with NP gauge charged (10%-20%).',
    description_jp: 'NPをチャージ(10〜20%)',
    description_jp_furigana: null,
    position: '2',
    icon_url: '/media/icons/skill/np_start.webp'
  },
  // Append skill 4
  {
    name_en: 'Special Attack Finesse Improvement',
    name_jp: '特撃技巧向上',
    name_jp_furigana: [
      { kanji: '特', reading: 'とく' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '技', reading: 'ぎ' },
      { kanji: '巧', reading: 'こう' },
      { kanji: '向', reading: 'こう' },
      { kanji: '上', reading: 'じょう' }
    ],
    description_en: 'Increases own critical damage (20%-30%).',
    description_jp: 'クリティカル威力アップ(20〜30%)',
    description_jp_furigana: [
      { kanji: '威', reading: 'い' },
      { kanji: '力', reading: 'りょく' }
    ],
    position: '4',
    icon_url: '/media/icons/skill/critical_damage_up.webp'
  },
  // Append skill 5
  {
    name_en: 'Skill Reloading',
    name_jp: 'スキル再装填',
    name_jp_furigana: [
      { kanji: '再', reading: 'さい' },
      { kanji: '装', reading: 'そう' },
      { kanji: '填', reading: 'てん' }
    ],
    description_en: 'Reduces activated skill cooldown by 1 for (1-3) times. (Only once per skill)',
    description_jp: 'スキル使用後に、使用スキルのCT1短縮<各スキル1回>(1〜3回)',
    description_jp_furigana: [
      { kanji: '使', reading: 'し' },
      { kanji: '用', reading: 'よう' },
      { kanji: '後', reading: 'ご' },
      { kanji: '使', reading: 'し' },
      { kanji: '用', reading: 'よう' },
      { kanji: '短', reading: 'たん' },
      { kanji: '縮', reading: 'しゅく' },
      { kanji: '各', reading: 'かく' },
      { kanji: '回', reading: 'かい' },
      { kanji: '回', reading: 'かい' }
    ],
    position: '5',
    icon_url: '/media/icons/skill/skill_cooldown_down.webp'
  },
  // Append skill 3 (Rider)
  {
    name_en: 'Anti-Rider Attack Damage Aptitude',
    name_jp: '対騎攻撃適性',
    name_jp_furigana: [
      { kanji: '対', reading: 'たい' },
      { kanji: '騎', reading: 'き' },
      { kanji: '攻', reading: 'こう' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '適', reading: 'てき' },
      { kanji: '性', reading: 'せい' }
    ],
    description_en: 'Increases own attack against Rider enemies (20%-30%).',
    description_jp: 'ライダーに対する攻撃力アップ(20〜30%)',
    description_jp_furigana: [
      { kanji: '対', reading: 'たい' },
      { kanji: '攻', reading: 'こう' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '力', reading: 'りょく' }
    ],
    position: '3',
    icon_url: '/media/icons/skill/attack_up_rider.png'
  }
]

// Sample noble phantasms data
const noblePhantasms = [
  // Artoria Pendragon NP
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Excalibur Sword of Promised Victory',
    name_jp: '約束された勝利の剣エクスカリバー',
    name_jp_furigana: [
      { kanji: '約', reading: 'やく' },
      { kanji: '束', reading: 'そく' },
      { kanji: '勝', reading: 'しょう' },
      { kanji: '利', reading: 'り' },
      { kanji: '剣', reading: 'けん' }
    ],
    description_en: 'Deals damage to all enemies (400%-600%). Charges own NP gauge. (20%-50%)',
    description_jp: '敵全体に強力な攻撃(400%-600%)自身のNPチャージ(20%-50%)',
    description_jp_furigana: [
      { kanji: '敵', reading: 'てき' },
      { kanji: '全', reading: 'ぜん' },
      { kanji: '体', reading: 'たい' },
      { kanji: '強', reading: 'きょう' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '攻', reading: 'こう' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '自', reading: 'じ' },
      { kanji: '身', reading: 'しん' }
    ],
    level: 1,
    upgrade: 0
  },
  {
    servant_name: 'Artoria Pendragon',
    name_en: 'Excalibur 2 Sword of Promised Victory',
    name_jp: '約束された勝利の剣エクスカリバー',
    name_jp_furigana: [
      { kanji: '約', reading: 'やく' },
      { kanji: '束', reading: 'そく' },
      { kanji: '勝', reading: 'しょう' },
      { kanji: '利', reading: 'り' },
      { kanji: '剣', reading: 'けん' }
    ],
    description_en: 'Deals damage to all enemies (400%-600%). Charges own NP gauge. (20%-50%)',
    description_jp: '敵全体に強力な攻撃(400%-600%)自身のNPチャージ(20%-50%)',
    description_jp_furigana: [
      { kanji: '敵', reading: 'てき' },
      { kanji: '全', reading: 'ぜん' },
      { kanji: '体', reading: 'たい' },
      { kanji: '強', reading: 'きょう' },
      { kanji: '力', reading: 'りょく' },
      { kanji: '攻', reading: 'こう' },
      { kanji: '撃', reading: 'げき' },
      { kanji: '自', reading: 'じ' },
      { kanji: '身', reading: 'しん' }
    ],
    level: 1,
    upgrade: 0
  }
];

// Servant trait relationships
const servantTraits = [
  // Artoria Pendragon
  { servant_name: 'Artoria Pendragon', trait_names: ['Earth', 'Human', 'King', 'Female', 'Riding'] },
];

// Servant append skill relationships
const servantAppendSkills = [
  // Artoria Pendragon
  {
    servant_name: 'Artoria Pendragon',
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

// Skill-trait relationships
const skillTraits = [
  // Charisma trait
  { skill_name: 'Charisma B', trait_names: ['King'] },
  // Mana Burst trait
  { skill_name: 'Mana Burst', trait_names: ['Magic Resistance'] }
];

// Noble phantasm-trait relationships
const noblePhantasmTraits = [
  // Excalibur traits
  { noble_phantasm_name: 'Excalibur Sword of Promised Victory', trait_names: ['Buster', 'Anti-Fortress', 'King'] },
];

db.serialize(() => {
  // Insert traits
  console.log('Inserting traits..  .');
  const traitStmt = db.prepare('INSERT OR IGNORE INTO traits (name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, type, target) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

  traits.forEach(trait => {
    traitStmt.run(
      trait.name_en,
      trait.name_jp,
      JSON.stringify(trait.name_jp_furigana),
      trait.description_en,
      trait.description_jp,
      JSON.stringify(trait.description_jp_furigana),
      trait.type,
      trait.target
    );
  });
  traitStmt.finalize();

  // Insert craft essences
  console.log('Inserting craft essences...');
  const ceStmt = db.prepare('INSERT OR IGNORE INTO craft_essences (external_id, name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, rarity, level, icon_url, portrait_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

  craftEssences.forEach(ce => {
    ceStmt.run(
      ce.external_id,
      ce.name_en,
      ce.name_jp,
      JSON.stringify(ce.name_jp_furigana),
      ce.description_en,
      ce.description_jp,
      JSON.stringify(ce.description_jp_furigana),
      ce.rarity,
      ce.level,
      ce.icon_url,
      ce.portrait_url
    );
  });
  ceStmt.finalize();

  // Insert append skills
  console.log('Inserting append skills.. .');
  const asStmt = db.prepare('INSERT OR IGNORE INTO append_skills (name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, position, icon_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

  appendSkills.forEach(as => {
    asStmt.run(
      as.name_en,
      as.name_jp,
      JSON.stringify(as.name_jp_furigana),
      as.description_en,
      as.description_jp,
      JSON.stringify(as.description_jp_furigana),
      as.position,
      as.icon_url
    );
  });
  asStmt.finalize();

  // Insert servants
  console.log('Inserting servants...');
  const servantStmt = db.prepare('INSERT OR IGNORE INTO servants (external_id, name_en, name_jp, name_jp_furigana, class, rarity, bond_level, bond_exp, bond_craft_essence, level, icon_url, portrait_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

  servants.forEach(servant => {
    servantStmt.run(
      servant.external_id,
      servant.name_en,
      servant.name_jp,
      JSON.stringify(servant.name_jp_furigana),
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
        db.get('SELECT id FROM servants WHERE name_en = ?', [skill.servant_name], (err: any, servant: any) => {
          if (err || !servant) {
            console.error(`Error finding servant ${skill.servant_name}:`, err);
            resolve();
            return;
          }

          db.run(
            'INSERT OR IGNORE INTO skills (servant_id, name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, position, cooldown, level, upgrade, icon_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              servant.id,
              skill.name_en,
              skill.name_jp,
              JSON.stringify(skill.name_jp_furigana),
              skill.description_en,
              skill.description_jp,
              JSON.stringify(skill.description_jp_furigana),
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
        db.get('SELECT id FROM servants WHERE name_en = ?', [np.servant_name], (err: any, servant: any) => {
          if (err || !servant) {
            console.error(`Error finding servant ${np.servant_name}:`, err);
            resolve();
            return;
          }

          db.run(
            'INSERT OR IGNORE INTO noble_phantasms (servant_id, name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, level, upgrade) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              servant.id,
              np.name_en,
              np.name_jp,
              JSON.stringify(np.name_jp_furigana),
              np.description_en,
              np.description_jp,
              JSON.stringify(np.description_jp_furigana),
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
          db.get('SELECT id FROM servants WHERE name_en = ?', [relationship.servant_name], (err: any, servant: any) => {
            if (err || !servant) {
              console.error(`Error finding servant ${relationship.servant_name}:`, err);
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
            const traitPromises = relationship.trait_names.map(traitName =>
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
          db.get('SELECT id FROM servants WHERE name_en = ?', [relationship.servant_name], (err: any, servant: any) => {
            if (err || !servant) {
              console.error(`Error finding servant ${relationship.servant_name}:`, err);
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
            console.log(`⚔️ Inserted ${servants.length} servants`);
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