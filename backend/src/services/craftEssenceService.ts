// import db from '../database/connection';
// import { 
//   CraftEssence, 
//   CreateCraftEssenceRequest, 
//   UpdateCraftEssenceRequest, 
//   CraftEssenceFilters,
//   PaginationOptions,
//   PaginatedResponse
// } from '@shared/types';

// import { Servant } from '@shared/types';

export class CraftEssenceService {
  // // Get all servants with optional filtering and pagination
  // async getCraftEssences(filters: CraftEssenceFilters = {}, pagination: PaginationOptions = { page: 1, limit: 50 }): Promise<PaginatedResponse<CraftEssence>> {
  //   return new Promise((resolve, reject) => {
  //     let whereClause = 'WHERE 1=1';
  //     const params: any[] = [];
      
  //     if (filters.rarity) {
  //       whereClause += ' AND ce.rarity = ?';
  //       params.push(filters.rarity);
  //     }
      
  //     if (filters.min_level) {
  //       whereClause += ' AND ce.level >= ?';
  //       params.push(filters.min_level);
  //     }
      
  //     if (filters.max_level) {
  //       whereClause += ' AND ce.level <= ?';
  //       params.push(filters.max_level);
  //     }
      
  //     if (filters.search) {
  //       whereClause += ' AND (ce.name_en LIKE ? OR ce.name_jp LIKE ? OR ce.external_id LIKE ?)';
  //       const searchTerm = `%${filters.search}%`;
  //       params.push(searchTerm, searchTerm, searchTerm, searchTerm);
  //     }
      
  //     // Get total count
  //     const countQuery = `SELECT COUNT(*) as total FROM craft_essences ce ${whereClause}`;
      
  //     db.get(countQuery, params, (err, result: any) => {
  //       if (err) {
  //         reject(err);
  //         return;
  //       }
        
  //       const total = result.total;
  //       const totalPages = Math.ceil(total / pagination.limit);
  //       const offset = (pagination.page - 1) * pagination.limit;
        
  //       // Get servants with traits
  //       const query = `
  //         SELECT 
  //           ce.*,
  //           GROUP_CONCAT(t.id) as trait_ids,
  //           GROUP_CONCAT(t.name_en) as trait_names_en,
  //           GROUP_CONCAT(t.name_jp) as trait_names_jp,
  //           GROUP_CONCAT(t.description_en) as trait_descriptions_en,
  //           GROUP_CONCAT(t.description_jp) as trait_descriptions_jp
  //         FROM craft_essences ce
  //         LEFT JOIN craft_essence_traits cet ON ce.id = cet.craft_essence_id
  //         LEFT JOIN traits t ON cet.trait_id = t.id
  //         ${whereClause}
  //         GROUP BY ce.id
  //         ORDER BY ce.rarity DESC, ce.level DESC, ce.name_en ASC
  //         LIMIT ? OFFSET ?
  //       `;
        
  //       db.all(query, [...params, pagination.limit, offset], (err, rows: any[]) => {
  //         if (err) {
  //           reject(err);
  //           return;
  //         }
          
  //         const craftEssences: CraftEssence[] = rows.map(row => ({
  //           id: row.id,
  //           external_id: row.external_id,
  //           name_en: row.name_en,
  //           name_jp: row.name_jp,
  //           name_jp_furigana: row.name_jp_furigana,
	// 					description_en: row.description_en,
  //           description_jp: row.description_jp,
  //           description_jp_furigana: row.description_jp_furigana,
  //           rarity: row.rarity,
  //           level: row.level,
  //           max_level: row.max_level,
  //           icon_url: row.icon_url,
  //           portrait_url: row.portrait_url,
  //           created_at: row.created_at,
  //           traits: row.trait_ids ? row.trait_ids.split(',').map((id: string, index: number) => ({
  //             id: parseInt(id),
  //             name_en: row.trait_names_en.split(',')[index]?.trim(),
  //             name_jp: row.trait_names_jp?.split(',')[index]?.trim(),
  //             name_jp_furigana: row.trait_names_jp_furigana?.split(',')[index]?.trim(),
  //             description_en: row.trait_descriptions_en?.split(',')[index]?.trim(),
  //             description_jp: row.trait_descriptions_jp?.split(',')[index]?.trim(),
  //             description_jp_furigana: row.trait_descriptions_jp_furigana?.split(',')[index]?.trim(),
  //             created_at: row.trait_created_at.split(',')[index]?.trim()
  //           })) : []
  //         }));
          
  //         resolve({
  //           data: craftEssences,
  //           pagination: {
  //             page: pagination.page,
  //             limit: pagination.limit,
  //             total,
  //             total_pages: totalPages
  //           }
  //         });
  //       });
  //     });
  //   });
  // }
	// //TODO
  // // Get servant by ID with traits
  // async getCraftEssenceById(id: number): Promise<CraftEssence | null> {
  //   return new Promise((resolve, reject) => {
  //     const query = `
  //       SELECT 
  //         s.*,
  //         GROUP_CONCAT(t.id) as trait_ids,
  //         GROUP_CONCAT(t.name_en) as trait_names_en,
  //         GROUP_CONCAT(t.name_jp) as trait_names_jp,
  //         GROUP_CONCAT(t.name_jp_furigana) as trait_names_jp_furigana,
  //         GROUP_CONCAT(t.description_en) as trait_descriptions_en,
  //         GROUP_CONCAT(t.description_jp) as trait_descriptions_jp
  //       FROM servants s
  //       LEFT JOIN servant_traits st ON s.id = st.servant_id
  //       LEFT JOIN traits t ON st.trait_id = t.id
  //       WHERE s.id = ?
  //       GROUP BY s.id
  //     `;
      
  //     db.get(query, [id], (err, row: any) => {
  //       if (err) {
  //         reject(err);
  //         return;
  //       }
        
  //       if (!row) {
  //         resolve(null);
  //         return;
  //       }
        
  //       const servant: Servant = {
  //         id: row.id,
  //         external_id: row.external_id,
  //         name_en: row.name_en,
  //         name_jp: row.name_jp,
  //         name_jp_furigana: row.name_jp_furigana,
  //         class: row.class,
  //         rarity: row.rarity,
  //         bond_level: row.bond_level,
  //         bond_exp: row.bond_exp,
  //         bond_craft_essence: row.bond_craft_essence,
  //         level: row.level,
  //         icon_url: row.icon_url,
  //         portrait_url: row.portrait_url,
  //         created_at: row.created_at,
  //         traits: row.trait_ids ? row.trait_ids.split(',').map((id: string, index: number) => ({
  //           id: parseInt(id),
  //           name_en: row.trait_names_en.split(',')[index]?.trim(),
  //           name_jp: row.trait_names_jp?.split(',')[index]?.trim() || null,
  //           name_jp_furigana: row.trait_names_jp_furigana?.split(',')[index]?.trim() || null,
  //           description_en: row.trait_descriptions_en?.split(',')[index]?.trim() || null,
  //           description_jp: row.trait_descriptions_jp?.split(',')[index]?.trim() || null,
  //           description_jp_furigana: null,
  //           created_at: ''
  //         })) : []
  //       };
        
  //       resolve(servant);
  //     });
  //   });
  // }
  // //TODO
  // // Create new servant
  // async createCraftEssence(servantData: CreateCraftEssenceRequest): Promise<CraftEssence> {
  //   return new Promise((resolve, reject) => {
  //     const self = this;
      
  //     db.run(
  //       `INSERT INTO servants (
  //         external_id, name_en, name_jp, name_jp_furigana, 
  //         class, rarity, bond_level, bond_exp, bond_craft_essence, 
  //         level, max_level, icon_url, portrait_url
  //       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  //       [
  //         servantData.external_id,
  //         servantData.name_en,
  //         servantData.name_jp || null,
  //         servantData.name_jp_furigana || null,
  //         servantData.rarity,
  //         servantData.level || 1,
  //         servantData.icon_url || null,
  //         servantData.portrait_url || null
  //       ],
  //       function(err) {
  //         if (err) {
  //           reject(err);
  //           return;
  //         }
          
  //         const servantId = this.lastID;
          
  //         // Add traits if provided
  //         if (servantData.trait_ids && servantData.trait_ids.length > 0) {
  //           const traitStmt = db.prepare('INSERT INTO servant_traits (servant_id, trait_id) VALUES (?, ?)');
            
  //           servantData.trait_ids.forEach(traitId => {
  //             traitStmt.run(servantId, traitId);
  //           });
            
  //           traitStmt.finalize();
  //         }
          
  //         // Return the created servant
  //         self.getCraftEssenceById(servantId).then(servant => {
  //           if (servant) {
  //             resolve(servant);
  //           } else {
  //             reject(new Error('Failed to retrieve created servant'));
  //           }
  //         }).catch(reject);
  //       }
  //     );
  //   });
  // }
  // //TODO
  // // Update servant
  // async updateCraftEssence(id: number, updates: UpdateCraftEssenceRequest): Promise<CraftEssence | null> {
  //   return new Promise((resolve, reject) => {
  //     const self = this;
  //     const updateFields: string[] = [];
  //     const params: any[] = [];
      
  //     // Build dynamic update query
  //     if (updates.external_id !== undefined) {
  //       updateFields.push('external_id = ?');
  //       params.push(updates.external_id);
  //     }
  //     if (updates.name_en !== undefined) {
  //       updateFields.push('name_en = ?');
  //       params.push(updates.name_en);
  //     }
  //     if (updates.name_jp !== undefined) {
  //       updateFields.push('name_jp = ?');
  //       params.push(updates.name_jp);
  //     }
  //     if (updates.name_jp_furigana !== undefined) {
  //       updateFields.push('name_jp_furigana = ?');
  //       params.push(updates.name_jp_furigana);
  //     }
  //     if (updates.rarity !== undefined) {
  //       updateFields.push('rarity = ?');
  //       params.push(updates.rarity);
  //     }
  //     if (updates.level !== undefined) {
  //       updateFields.push('level = ?');
  //       params.push(updates.level);
  //     }
  //     if (updates.icon_url !== undefined) {
  //       updateFields.push('icon_url = ?');
  //       params.push(updates.icon_url);
  //     }
  //     if (updates.portrait_url !== undefined) {
  //       updateFields.push('portrait_url = ?');
  //       params.push(updates.portrait_url);
  //     }
      
  //     if (updateFields.length === 0) {
  //       resolve(null);
  //       return;
  //     }
      
  //     params.push(id);
      
  //     db.run(
  //       `UPDATE servants SET ${updateFields.join(', ')} WHERE id = ?`,
  //       params,
  //       function(err) {
  //         if (err) {
  //           reject(err);
  //           return;
  //         }
          
  //         if (this.changes === 0) {
  //           resolve(null);
  //           return;
  //         }
          
  //         // Update traits if provided
  //         if (updates.trait_ids !== undefined) {
  //           // Remove existing traits
  //           db.run('DELETE FROM servant_traits WHERE servant_id = ?', [id]);
            
  //           // Add new traits
  //           if (updates.trait_ids && updates.trait_ids.length > 0) {
  //             const traitStmt = db.prepare('INSERT INTO servant_traits (servant_id, trait_id) VALUES (?, ?)');
              
  //             updates.trait_ids.forEach(traitId => {
  //               traitStmt.run(id, traitId);
  //             });
              
  //             traitStmt.finalize();
  //           }
  //         }
          
  //         // Return the updated servant
  //         self.getCraftEssenceById(id).then(servant => {
  //           resolve(servant);
  //         }).catch(reject);
  //       }
  //     );
  //   });
  // }
  // //TODO
  // // Delete servant
  // async deleteCraftEssence(id: number): Promise<boolean> {
  //   return new Promise((resolve, reject) => {
  //     db.run('DELETE FROM servants WHERE id = ?', [id], function(err) {
  //       if (err) {
  //         reject(err);
  //         return;
  //       }
        
  //       resolve(this.changes > 0);
  //     });
  //   });
  // }
}