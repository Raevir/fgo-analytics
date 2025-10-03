import db from '../database/connection';
import {
  NoblePhantasm
} from '../types';
import { TraitService } from './traitService';

export class NoblePhantasmService {
  private traitService: TraitService;

  constructor() {
    this.traitService = new TraitService();
  }

  // Get all noble phantasms
  async getNoblePhantasms(): Promise<NoblePhantasm[]> {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM noble_phantasms ORDER BY name_en', (err, rows: any[]) => {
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
          level: row.level,
          upgrade: row.upgrade,
          created_at: row.created_at
        })));
      });
    });
  }

  async getNoblePhantasmsByServantIds(servantIds: number | number[]): Promise<{ [servantId: number]: NoblePhantasm[] }> {
    const servantIdsArray = Array.isArray(servantIds) ? servantIds : [servantIds];
    if (servantIdsArray.length === 0) return {};

    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          np.*,
          (
            SELECT t.name_en 
            FROM noble_phantasm_traits npt 
            JOIN traits t ON npt.trait_id = t.id 
            WHERE npt.noble_phantasm_id = np.id 
            AND t.name_en IN ('Arts', 'Buster', 'Quick')
            LIMIT 1
          ) AS card_type,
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
        FROM noble_phantasms np
        LEFT JOIN noble_phantasm_traits npt ON np.id = npt.noble_phantasm_id
        LEFT JOIN traits t ON npt.trait_id = t.id
        WHERE np.servant_id IN (${servantIdsArray.join(',')})
        GROUP BY np.id
      `;

      db.all(query, [], (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }

        const noblePhantasmsByServantId: { [key: number]: NoblePhantasm[] } = {};

        rows.forEach(row => {
          if (!noblePhantasmsByServantId[row.servant_id]) {
            noblePhantasmsByServantId[row.servant_id] = [];
          }

          const npTraits = row.traits ? JSON.parse(row.traits) : [];

          noblePhantasmsByServantId[row.servant_id].push({
            id: row.id,
            servant_id: row.servant_id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            description_en: row.description_en,
            description_jp: row.description_jp,
            description_jp_furigana: row.description_jp_furigana ? JSON.parse(row.description_jp_furigana) : undefined,
            level: row.level,
            upgrade: row.upgrade,
            created_at: row.created_at,
            icon_url: this.getCardIconUrl(row.card_type),
            traits: npTraits.map((t: any) => ({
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

        resolve(noblePhantasmsByServantId);
      });
    });
  }

  async createNoblePhantasmForServant(
    servantId: number,
    np: Partial<NoblePhantasm>
  ): Promise<number> {
    const insertQuery = `
      INSERT INTO noble_phantasms (
        servant_id, name_en, name_jp, name_jp_furigana,
        description_en, description_jp, description_jp_furigana,
        level, upgrade
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const insertValues = [
      servantId,
      np.name_en || "",
      np.name_jp || "",
      JSON.stringify(np.name_jp_furigana || []),
      np.description_en || "",
      np.description_jp || "",
      JSON.stringify(np.description_jp_furigana || []),
      np.level ?? 1,
      np.upgrade ?? 0
    ];

    return await new Promise<number>((resolve, reject) => {
      db.run(insertQuery, insertValues, function (err) {
        if (err) reject(err);
        else resolve(this.lastID); // return new NP id
      });
    });
  }

  async updateOrCreateNoblePhantasmsForServant(
    servantId: number,
    updateData: Partial<NoblePhantasm>[]
  ): Promise<void> {
    const self = this;

    // DELETION currently bugged
    // might delete all before iteraing

    for (const np of updateData) {
      let npId = np.id;

      if (!npId) {
        // === CREATE ===
        npId = await self.createNoblePhantasmForServant(servantId, np);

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
          level: "level",
          upgrade: "upgrade"
        };

        for (const [key, value] of Object.entries(np)) {
          if (fieldMap[key] && value !== undefined) {
            updateFields.push(`${fieldMap[key]} = ?`);
            if (key.includes("furigana")) {
              updateValues.push(JSON.stringify(value));
            } else {
              updateValues.push(value);
            }
          }
        }

        updateValues.push(npId);
        updateValues.push(servantId);

        const updateQuery = `
          UPDATE noble_phantasms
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
      if (np.traits) {
        await self.traitService.updateTraitsFor(npId!, np.traits, "noble_phantasm");
      }
    }
  }

  getCardIconUrl = (cardType: number): string => {
    if (!cardType) return '/media/icons/np/Default.webp';

    return `/media/icons/np/${cardType}.webp`;
  };
}