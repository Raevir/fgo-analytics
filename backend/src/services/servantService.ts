import db from '../database/connection';
import {
  Servant,
  ServantFilters,
  PaginationOptions,
  PaginatedResponse,
} from '@shared/types'
import { ServantClass } from '@shared/constants/classes';
import { TraitService } from './traitService';
import { NoblePhantasmService } from './noblePhantasmService';
import { SkillService } from './skillService';
import { AppendSkillService } from './appendSkillService';

export class ServantService {
  private traitService: TraitService;
  private noblePhantasmService: NoblePhantasmService;
  private skillService: SkillService;
  private appendSkillService: AppendSkillService;

  constructor() {
    this.traitService = new TraitService();
    this.noblePhantasmService = new NoblePhantasmService();
    this.skillService = new SkillService();
    this.appendSkillService = new AppendSkillService();
  }

  async getServants(
    filters: ServantFilters = {},
    pagination: PaginationOptions = { page: 1, limit: 2000 }
  ): Promise<PaginatedResponse<Servant>> {
    return new Promise((resolve, reject) => {
      let whereClause = 'WHERE 1=1';
      const params: any[] = [];

      // Apply filters
      if (filters.class) {
        whereClause += ' AND s.class = ?';
        params.push(filters.class);
      }

      if (filters.rarity) {
        whereClause += ' AND s.rarity = ?';
        params.push(filters.rarity);
      }

      if (filters.min_level) {
        whereClause += ' AND s.level >= ?';
        params.push(filters.min_level);
      }

      if (filters.max_level) {
        whereClause += ' AND s.level <= ?';
        params.push(filters.max_level);
      }

      if (filters.min_bond_level) {
        whereClause += ' AND s.bond_level >= ?';
        params.push(filters.min_bond_level);
      }

      if (filters.max_bond_level) {
        whereClause += ' AND s.bond_level <= ?';
        params.push(filters.max_bond_level);
      }

      if (filters.search) {
        whereClause += ' AND (s.name_en LIKE ? OR s.name_jp LIKE ? OR s.class LIKE ? OR s.external_id LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }

      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM servants s ${whereClause}`;

      db.get(countQuery, params, async (err, result: any) => {
        if (err) {
          reject(err);
          return;
        }

        const total = result.total;
        const totalPages = Math.ceil(total / pagination.limit);
        const offset = (pagination.page - 1) * pagination.limit;

        try {
          // Get basic servant data
          const servantsQuery = `
            SELECT s.* 
            FROM servants s
            ${whereClause}
            ORDER BY s.rarity DESC, s.level DESC, s.name_en ASC
            LIMIT ? OFFSET ?
          `;

          const servantsRows: any[] = await new Promise((resolve, reject) => {
            db.all(servantsQuery, [...params, pagination.limit, offset], (err, rows) => {
              if (err) reject(err);
              else resolve(rows);
            });
          });

          if (servantsRows.length === 0) {
            resolve({
              data: [],
              pagination: {
                page: pagination.page,
                limit: pagination.limit,
                total,
                total_pages: totalPages
              }
            });
            return;
          }

          const servantIds = servantsRows.map(row => row.id);

          // Get related traits, noble phantasms, skills
          const [traitsByServantId, noblePhantasmsByServantId, skillsByServantId, appendSkillsByServantId] = await Promise.all([
            this.traitService.getTraitsByServantIds(servantIds),
            this.noblePhantasmService.getNoblePhantasmsByServantIds(servantIds),
            this.skillService.getSkillsByServantIds(servantIds),
            this.skillService.getAppendSkillsByServantIds(servantIds)
          ]);

          // Combine everything
          const servants: Servant[] = servantsRows.map(row => ({
            id: row.id,
            external_id: row.external_id,
            name_en: row.name_en,
            name_jp: row.name_jp,
            name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
            class: row.class,
            is_grand: row.is_grand,
            rarity: row.rarity,
            bond_level: row.bond_level,
            bond_exp: row.bond_exp,
            bond_craft_essence: row.bond_craft_essence,
            level: row.level,
            icon_url: row.icon_url,
            portrait_url: row.portrait_url,
            created_at: row.created_at,
            skills: skillsByServantId[row.id] || [],
            append_skills: appendSkillsByServantId[row.id] || [],
            noble_phantasms: noblePhantasmsByServantId[row.id] || [],
            traits: traitsByServantId[row.id] || []
          }));

          resolve({
            data: servants,
            pagination: {
              page: pagination.page,
              limit: pagination.limit,
              total,
              total_pages: totalPages
            }
          });

        } catch (error) {
          reject(error);
        }
      });
    });
  }

  async getServantById(servantId: number): Promise<Servant | null> {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          s.*
        FROM servants s
        WHERE s.id = ?
        GROUP BY s.id
      `;

      db.get(query, [servantId], async (err, row: any) => {
        if (err) {
          reject(err);
          return;
        }

        if (!row) {
          resolve(null);
          return;
        }

        // Get related traits, noble phantasms, skills
        const [traitsByServantId, noblePhantasmsByServantId, skillsByServantId, appendSkillsByServantId] = await Promise.all([
          this.traitService.getTraitsByServantIds(servantId),
          this.noblePhantasmService.getNoblePhantasmsByServantIds(servantId),
          this.skillService.getSkillsByServantIds(servantId),
          this.skillService.getAppendSkillsByServantIds(servantId)
        ]);

        const servant: Servant = {
          id: row.id,
          external_id: row.external_id,
          name_en: row.name_en,
          name_jp: row.name_jp,
          name_jp_furigana: row.name_jp_furigana ? JSON.parse(row.name_jp_furigana) : undefined,
          class: row.class,
          is_grand: row.is_grand,
          rarity: row.rarity,
          bond_level: row.bond_level,
          bond_exp: row.bond_exp,
          bond_craft_essence: row.bond_craft_essence,
          level: row.level,
          icon_url: row.icon_url,
          portrait_url: row.portrait_url,
          created_at: row.created_at,
          skills: skillsByServantId[row.id] || [],
          append_skills: appendSkillsByServantId[row.id] || [],
          noble_phantasms: noblePhantasmsByServantId[row.id] || [],
          traits: traitsByServantId[row.id] || []
        };

        resolve(servant);
      });
    });
  }

  async createServant(servant: Partial<Servant>): Promise<number> {
    const insertQuery = `
      INSERT INTO servants (
        external_id, name_en, name_jp, name_jp_furigana, class, is_grand,
        rarity, bond_level, bond_exp, bond_craft_essence,
        level, icon_url, portrait_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    if (servant.class) {
      if (servant.class.startsWith("GRAND_")) {
        servant.class = servant.class.substring(6) as ServantClass;
        servant.is_grand = true;
      } else {
        servant.is_grand = false;
      }
    }

    const insertValues = [
      servant.external_id ?? null,
      servant.name_en ?? "",
      servant.name_jp ?? "",
      JSON.stringify(servant.name_jp_furigana || []),
      servant.class ?? null,
      servant.is_grand ?? 0,
      servant.rarity ?? null,
      servant.bond_level ?? null,
      servant.bond_exp ?? null,
      servant.bond_craft_essence ?? null,
      servant.level ?? 1,
      servant.icon_url ?? null,
      servant.portrait_url ?? null,
    ];

    return await new Promise<number>((resolve, reject) => {
      db.run(insertQuery, insertValues, function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      });
    });
  }

  async createOrUpdateServant(
    servantId: number | null,
    data: Partial<Servant>
  ): Promise<Servant | null> {
    const self = this;

    return new Promise((resolve, reject) => {
      db.run("BEGIN TRANSACTION", async (err) => {
        if (err) {
          reject(err);
          return;
        }

        try {
          let currentId = servantId;

          // === CREATE ===
          if (!currentId) {
            currentId = await self.createServant(data);
          } else {
            // === UPDATE ===
            const updateFields: string[] = [];
            const updateValues: any[] = [];

            if (data.class) {
              if (data.class.startsWith("GRAND_")) {
                data.class = data.class.substring(6) as ServantClass;
                data.is_grand = true;
              } else {
                data.is_grand = false;
              }
            }

            const fieldMap: Record<string, string> = {
              external_id: "external_id",
              name_en: "name_en",
              name_jp: "name_jp",
              name_jp_furigana: "name_jp_furigana",
              class: "class",
              is_grand: "is_grand",
              rarity: "rarity",
              bond_level: "bond_level",
              bond_exp: "bond_exp",
              bond_craft_essence: "bond_craft_essence",
              level: "level",
              icon_url: "icon_url",
              portrait_url: "portrait_url",
            };

            for (const [key, value] of Object.entries(data)) {
              if (fieldMap[key] && value !== undefined) {
                updateFields.push(`${fieldMap[key]} = ?`);
                if (key.includes("furigana")) {
                  updateValues.push(JSON.stringify(value));
                } else {
                  updateValues.push(value);
                }
              }
            }

            if (updateFields.length > 0) {
              updateValues.push(currentId);

              const updateQuery = `
                UPDATE servants
                SET ${updateFields.join(", ")}
                WHERE id = ?
              `;

              await new Promise<void>((resolveUpdate, rejectUpdate) => {
                db.run(updateQuery, updateValues, function (err) {
                  if (err) rejectUpdate(err);
                  else resolveUpdate();
                });
              });
            }
          }

          // === Related data updates ===
          if (data.skills) {
            await self.skillService.updateOrCreateSkillsForServant(
              currentId!,
              data.skills
            );
          }

          if (data.append_skills) {
            await self.appendSkillService.updateAppendSkillsForServant(
              currentId!,
              data.append_skills
            );
          }

          if (data.noble_phantasms) {
            await self.noblePhantasmService.updateOrCreateNoblePhantasmsForServant(
              currentId!,
              data.noble_phantasms
            );
          }

          if (data.traits) {
            await self.traitService.updateTraitsForServant(currentId!, data.traits);
          }

          db.run("COMMIT", async (err) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }

            try {
              const updatedServant = await self.getServantById(currentId!);
              resolve(updatedServant);
            } catch (fetchError) {
              reject(fetchError);
            }
          });
        } catch (e) {
          db.run("ROLLBACK");
          reject(e);
        }
      });
    });
  }

  async deleteServant(id: number): Promise<boolean> {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM servants WHERE id = ?', [id], function (err) {
        if (err) {
          reject(err);
          return;
        }

        resolve(this.changes > 0);
      });
    });
  }
}