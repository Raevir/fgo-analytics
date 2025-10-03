import db from '../database/connection';
import { AppendSkill } from '../types';

export class AppendSkillService {

  async getAppendSkills(): Promise<AppendSkill[]> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT
          aps.*
        FROM append_skills aps
        ORDER BY aps.id
      `;

      db.all(query, (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        resolve(rows.map(row => ({
          id: row.id,
          name_en: row.name_en,
          name_jp: row.name_jp,
          name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
          description_en: row.description_en,
          description_jp: row.description_jp,
          description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
          position: row.position,
          icon_url: row.icon_url,
          created_at: row.created_at
        })));
      });
    });
  }

  async getAppendSkillsServants(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT
          apss.*
        FROM append_skill_servants apss
        ORDER BY apss.servant_id
      `;

      db.all(query, (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        resolve(rows.map(row => ({
          servant_id: row.servant_id,
          append_skill_id: row.append_skill_id,
          level: row.level,
        })));
      });
    });
  }

  async updateAppendSkillsForServant(
    servantId: number,
    appendSkills: Partial<AppendSkill>[]
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const deleteQuery = `DELETE FROM append_skill_servants WHERE servant_id = ?`;
      db.run(deleteQuery, [servantId], (err) => {
        if (err) {
          reject(err);
          return;
        }

        if (!appendSkills || appendSkills.length === 0) {
          resolve();
          return;
        }

        const placeholders = appendSkills.map(() => '(?, ?, ?)').join(', ');
        const values = appendSkills.flatMap(appendSkill => [servantId, appendSkill.id, appendSkill.level]);

        const insertQuery = `INSERT INTO append_skill_servants (servant_id, append_skill_id, level) VALUES ${placeholders}`;

        db.run(insertQuery, values, (err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
    });
  }
}