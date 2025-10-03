import db from '../database/connection';
import {
  Trait
} from '../types';


export class TraitService {
  async getTraits(): Promise<Trait[]> {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM traits ORDER BY name_en', (err, rows: any[]) => {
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
          type: row.type,
          target: row.target,
          created_at: row.created_at
        })));
      });
    });
  }

  async getTraitsByServantIds(servantIds: number | number[]): Promise<{ [servantId: number]: Trait[] }> {
    const servantIdsArray = Array.isArray(servantIds) ? servantIds : [servantIds];
    if (servantIdsArray.length === 0) return {};

    return new Promise((resolve, reject) => {
      const query = `
        SELECT st.servant_id, st.applies_to, t.*
        FROM servant_traits st
        JOIN traits t ON st.trait_id = t.id
        WHERE st.servant_id IN (${servantIdsArray.join(',')})
        ORDER BY 
        CASE t.type
            WHEN 'ATTRIBUTE' THEN 1
            WHEN 'ALIGNMENT' THEN 2
            WHEN 'BUFF' THEN 3
            WHEN 'DEBUFF' THEN 4
            WHEN 'NEUTRAL' THEN 5
            ELSE 6
        END
      `;

      db.all(query, [], (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        const traitsByServantId: { [key: number]: Trait[] } = {};
        rows.forEach(row => {
          if (!traitsByServantId[row.servant_id]) {
            traitsByServantId[row.servant_id] = [];
          }

          traitsByServantId[row.servant_id].push({
            id: row.id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            type: row.type,
            target: row.target,
            applies_to: row.applies_to,
            created_at: row.created_at
          });
        });

        resolve(traitsByServantId);
      });
    });
  }

  async getTraitsUseCount(junction: string): Promise<Trait[]> {
    return new Promise((resolve, reject) => {
      const foreignKeyColumn = `${junction}_id`;
      const junctionTable = `${junction}_traits`;
      const query = `
        SELECT 
          t.id, 
          t.name_en,
          t.name_jp,
          t.name_jp_furigana,
          t.description_en,
          t.description_jp,
          t.description_jp_furigana,
          t.type,
          t.target,
          COUNT(${junctionTable}.${foreignKeyColumn}) as usage_count
        FROM traits t
        LEFT JOIN ${junctionTable} ON ${junctionTable}.trait_id = t.id
        GROUP BY t.id, t.name_en, t.type, t.target
        ORDER BY usage_count DESC, t.name_en ASC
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
          type: row.type,
          target: row.target,
          usage_count: row.usage_count,
          created_at: row.created_at
        })));
      });
    });
  }

  async updateTraitsFor(
    keyId: number,
    traits: Trait[],
    whom: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const deleteQuery = `DELETE FROM ${whom}_traits WHERE ${whom}_id = ?`;
      db.run(deleteQuery, [keyId], (err) => {
        if (err) {
          reject(err);
          return;
        }

        if (!traits || traits.length === 0) {
          resolve();
          return;
        }

        const placeholders = traits.map(() => '(?, ?)').join(', ');
        const values = traits.flatMap(trait => [keyId, trait.id]);

        const insertQuery = `INSERT INTO ${whom}_traits (${whom}_id, trait_id) VALUES ${placeholders}`;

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

  async getServantTraitsUseCount(): Promise<Trait[]> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          t.id, 
          t.name_en,
          t.name_jp,
          t.name_jp_furigana,
          t.description_en,
          t.description_jp,
          t.description_jp_furigana,
          t.type,
          t.target,
          st.applies_to,
          COUNT(st.servant_id) as usage_count
        FROM traits t
        LEFT JOIN servant_traits st ON st.trait_id = t.id
        GROUP BY t.id, t.name_en, t.type, t.target
        ORDER BY usage_count DESC, t.name_en ASC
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
          type: row.type,
          target: row.target,
          applies_to: row.target,
          usage_count: row.usage_count,
          created_at: row.created_at
        })));
      });
    });
  }

  async updateTraitsForServant(
    keyId: number,
    traits: Trait[],
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const deleteQuery = `DELETE FROM servant_traits WHERE servant_id = ?`;
      db.run(deleteQuery, [keyId], (err) => {
        if (err) {
          reject(err);
          return;
        }

        if (!traits || traits.length === 0) {
          resolve();
          return;
        }

        const placeholders = traits.map(() => '(?, ?, ?)').join(', ');
        const values = traits.flatMap(trait => [keyId, trait.id, trait.applies_to ?? null]);

        const insertQuery = `INSERT INTO servant_traits (servant_id, trait_id, applies_to) VALUES ${placeholders}`;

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

  // Create new trait
  async createTrait(traitData: Partial<Trait>): Promise<Trait> {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO traits (name_en, name_jp, name_jp_furigana, description_en, description_jp, description_jp_furigana, type, target)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        traitData.name_en,
        traitData.name_jp || null,
        traitData.name_jp_furigana ? JSON.stringify(traitData.name_jp_furigana) : null,
        traitData.description_en || null,
        traitData.description_jp || null,
        traitData.description_jp_furigana ? JSON.stringify(traitData.description_jp_furigana) : null,
        traitData.type || 'NEUTRAL',
        traitData.target || 'SELF'
      ];

      db.run(query, params, function (err) {
        if (err) {
          reject(err);
          return;
        }

        // Get the created trait
        db.get('SELECT * FROM traits WHERE id = ?', [this.lastID], (err, row: any) => {
          if (err) {
            reject(err);
            return;
          }

          resolve({
            id: row.id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            type: row.type,
            target: row.target,
            created_at: row.created_at
          });
        });
      });
    });
  }

  // Update trait
  async updateTrait(id: number, traitData: Partial<Trait>): Promise<Trait> {
    return new Promise((resolve, reject) => {
      const updateFields = [];
      const params = [];

      if (traitData.name_en !== undefined) {
        updateFields.push('name_en = ?');
        params.push(traitData.name_en);
      }
      if (traitData.name_jp !== undefined) {
        updateFields.push('name_jp = ?');
        params.push(traitData.name_jp);
      }
      if (traitData.name_jp_furigana !== undefined) {
        updateFields.push('name_jp_furigana = ?');
        params.push(traitData.name_jp_furigana ? JSON.stringify(traitData.name_jp_furigana) : null);
      }
      if (traitData.description_en !== undefined) {
        updateFields.push('description_en = ?');
        params.push(traitData.description_en);
      }
      if (traitData.description_jp !== undefined) {
        updateFields.push('description_jp = ?');
        params.push(traitData.description_jp);
      }
      if (traitData.description_jp_furigana !== undefined) {
        updateFields.push('description_jp_furigana = ?');
        params.push(traitData.description_jp_furigana ? JSON.stringify(traitData.description_jp_furigana) : null);
      }
      if (traitData.type !== undefined) {
        updateFields.push('type = ?');
        params.push(traitData.type);
      }
      if (traitData.target !== undefined) {
        updateFields.push('target = ?');
        params.push(traitData.target);
      }

      if (updateFields.length === 0) {
        reject(new Error('No fields to update'));
        return;
      }

      params.push(id);
      const query = `UPDATE traits SET ${updateFields.join(', ')} WHERE id = ?`;

      db.run(query, params, function (err) {
        if (err) {
          reject(err);
          return;
        }

        // Get the updated trait
        db.get('SELECT * FROM traits WHERE id = ?', [id], (err, row: any) => {
          if (err) {
            reject(err);
            return;
          }

          if (!row) {
            reject(new Error('Trait not found'));
            return;
          }

          resolve({
            id: row.id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            type: row.type,
            target: row.target,
            created_at: row.created_at
          });
        });
      });
    });
  }

  // Delete trait
  async deleteTrait(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM traits WHERE id = ?', [id], function (err) {
        if (err) {
          reject(err);
          return;
        }

        if (this.changes === 0) {
          reject(new Error('Trait not found'));
          return;
        }

        resolve();
      });
    });
  }

  // Get trait by ID
  async getTraitById(id: number): Promise<Trait> {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM traits WHERE id = ?', [id], (err, row: any) => {
        if (err) {
          reject(err);
          return;
        }

        if (!row) {
          reject(new Error('Trait not found'));
          return;
        }

        resolve({
          id: row.id,
          name_en: row.name_en,
          name_jp: row.name_jp,
          name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
          description_en: row.description_en,
          description_jp: row.description_jp,
          description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
          type: row.type,
          target: row.target,
          created_at: row.created_at
        });
      });
    });
  }
}