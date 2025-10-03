import db from '../database/connection';
import { Skill, AppendSkill } from '../types';
import { TraitService } from './traitService';

export class SkillService {
  private traitService: TraitService;

  constructor() {
    this.traitService = new TraitService();
  }

  async getSkills(): Promise<Skill[]> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT
          s.*
        FROM skills s
        LEFT JOIN skill_traits st ON s.id = st.skill_id
        LEFT JOIN traits t ON st.trait_id = t.id
        ORDER BY s.id
      `;

      db.all(query, (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        resolve(rows.map(row => ({
          id: row.id,
          servant_id: row.servant_id,
          name_en: row.name_en,
          name_jp: row.name_jp,
          name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
          description_en: row.description_en,
          description_jp: row.description_jp,
          description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
          position: row.position,
          cooldown: row.cooldown,
          level: row.level,
          upgrade: row.upgrade,
          icon_url: row.icon_url,
          created_at: row.created_at
        })));
      });
    });
  }

  async getSkillsByServantIds(servantIds: number | number[]): Promise<{ [servantId: number]: Skill[] }> {
    const servantIdsArray = Array.isArray(servantIds) ? servantIds : [servantIds];
    if (servantIdsArray.length === 0) return {};

    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          s.*,
          JSON_GROUP_ARRAY(
            JSON_OBJECT(
              'id', t.id,
              'name_en', t.name_en,
              'name_jp', t.name_jp,
              'name_jp_furigana', t.name_jp_furigana,
              'description_en', t.description_en,
              'description_jp', t.description_jp,
              'description_jp_furigana', t.description_jp_furigana,
              'type', t.type,
              'target', t.target
            )
          ) FILTER (WHERE t.id IS NOT NULL) AS traits
        FROM skills s
        LEFT JOIN skill_traits st ON s.id = st.skill_id
        LEFT JOIN traits t ON st.trait_id = t.id
        WHERE s.servant_id IN (${servantIdsArray.join(',')})
        GROUP BY s.id
      `;

      db.all(query, [], (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        const skillsByServantId: { [key: number]: Skill[] } = {};
        rows.forEach(row => {
          if (!skillsByServantId[row.servant_id]) {
            skillsByServantId[row.servant_id] = [];
          }

          const skillTraits = row.traits ? JSON.parse(row.traits) : [];

          skillsByServantId[row.servant_id].push({
            id: row.id,
            servant_id: row.servant_id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            position: row.position,
            cooldown: row.cooldown,
            level: row.level,
            upgrade: row.upgrade,
            created_at: row.created_at,
            icon_url: row.icon_url,
            traits: skillTraits.map((t: any) => ({
              id: t.id,
              name_en: t.name_en,
              name_jp: t.name_jp,
              name_jp_furigana: t.name_jp_furigana ? JSON.parse(t.name_jp_furigana) : undefined,
              description_en: t.description_en,
              description_jp: t.description_jp,
              description_jp_furigana: t.description_jp_furigana ? JSON.parse(t.description_jp_furigana) : undefined,
              type: t.type,
              target: t.target
            }))
          });
        });

        resolve(skillsByServantId);
      });
    });
  }

  async getAppendSkillsByServantIds(servantIds: number | number[]): Promise<{ [servantId: number]: AppendSkill[] }> {
    const servantIdsArray = Array.isArray(servantIds) ? servantIds : [servantIds];
    if (servantIdsArray.length === 0) return {};

    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          apss.*,
          apps.*
        FROM append_skill_servants apss
        LEFT JOIN append_skills apps ON apss.append_skill_id = apps.id
        WHERE apss.servant_id IN (${servantIdsArray.join(',')})
        ORDER BY apps.position
      `;

      db.all(query, [], (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        const AppendSkillsByServantId: { [key: number]: AppendSkill[] } = {};

        rows.forEach(row => {
          if (!AppendSkillsByServantId[row.servant_id]) {
            AppendSkillsByServantId[row.servant_id] = [];
          }

          AppendSkillsByServantId[row.servant_id].push({
            id: row.id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            position: row.position,
            level: row.level,
            created_at: row.created_at,
            icon_url: row.icon_url
          });
        });

        resolve(AppendSkillsByServantId);
      });
    });
  }

  async createSkillForServant(
    servantId: number,
    skill: Partial<Skill>
  ): Promise<number> {
    const insertQuery = `
      INSERT INTO skills (
        servant_id, name_en, name_jp, name_jp_furigana,
        description_en, description_jp, description_jp_furigana,
        position, cooldown, level, upgrade, icon_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const insertValues = [
      servantId,
      skill.name_en || "",
      skill.name_jp || "",
      JSON.stringify(skill.name_jp_furigana || []),
      skill.description_en || "",
      skill.description_jp || "",
      JSON.stringify(skill.description_jp_furigana || []),
      skill.position ?? 1,
      skill.cooldown ?? 1,
      skill.level ?? 1,
      skill.upgrade ?? 0,
      skill.icon_url ?? null
    ];

    return await new Promise<number>((resolve, reject) => {
      db.run(insertQuery, insertValues, function (err) {
        if (err) reject(err);
        else resolve(this.lastID); // return new Skill id
      });
    });
  }

  async updateOrCreateSkillsForServant(
    servantId: number,
    updateData: Partial<Skill>[]
  ): Promise<void> {
    const self = this;

    // DELETION currently bugged
    // might delete all before iteraing

    for (const skill of updateData) {
      let skillId = skill.id;

      if (!skillId) {
        // === CREATE ===
        skillId = await self.createSkillForServant(servantId, skill);

      } else {
        // === UPDATE ===
        const updateFields: string[] = [];
        const updateValues: any[] = [];

        const fieldMap: Record<string, string> = {
          name_en: "name_en",
          name_jp: "name_jp",
          name_jp_furigana: "name_jp_furigana",
          description_en: "description_en",
          description_jp: "description_jp",
          description_jp_furigana: "description_jp_furigana",
          position: "position",
          cooldown: "cooldown",
          level: "level",
          upgrade: "upgrade",
          icon_url: "icon_url"
        };

        for (const [key, value] of Object.entries(skill)) {
          if (fieldMap[key] && value !== undefined) {
            updateFields.push(`${fieldMap[key]} = ?`);
            if (key.includes("furigana")) {
              updateValues.push(JSON.stringify(value));
            } else {
              updateValues.push(value);
            }
          }
        }

        updateValues.push(skillId);
        updateValues.push(servantId);

        const updateQuery = `
          UPDATE skills
          SET ${updateFields.join(", ")}
          WHERE id = ? AND servant_id = ?
        `;

        await new Promise((resolve, reject) => {
          db.run(updateQuery, updateValues, function (err) {
            if (err) reject(err);
            else resolve(this);
          });
        });
      }

      // === TRAITS ===
      if (skill.traits) {
        await self.traitService.updateTraitsFor(skillId!, skill.traits, 'skill');
      }
    }
  }
}