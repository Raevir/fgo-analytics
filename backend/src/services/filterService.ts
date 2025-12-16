import { ServantFilterRequest } from '@shared/types';

export class ServantFilterService {
  static handleBase(filters: ServantFilterRequest): { wheres: string; params: any[]; page: number; limit: number; offset: number } {
    let wheres = 'WHERE 1=1';
    const params: any[] = [];

    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const offset = (page - 1) * limit;

    // Filters
    // Name
    if (filters.name && filters.name.trim()) {
      wheres += ' AND (s.name_en LIKE ? OR s.name_jp LIKE ?)';
      const searchTerm = `%${filters.name.trim()}%`;
      params.push(searchTerm, searchTerm);
    }

    // Class
    if (filters.class && filters.class.length > 0) {
      const placeholders = filters.class.map(() => '?').join(',');
      wheres += ` AND s.class IN (${placeholders})`;
      params.push(...filters.class);
    }

    // Rarity
    if (filters.rarity && filters.rarity.length > 0) {
      const placeholders = filters.rarity.map(() => '?').join(',');
      wheres += ` AND s.rarity IN (${placeholders})`;
      params.push(...filters.rarity);
    }

    // Level
    if (filters.level_from) {
      wheres += ' AND s.level >= ?';
      params.push(filters.level_from);
    }
    if (filters.level_to) {
      wheres += ' AND s.level <= ?';
      params.push(filters.level_to);
    }

    // Bond
    if (filters.bond_level) {
      wheres += ' AND s.bond_level = ?';
      params.push(filters.bond_level);
    }
    if (filters.bond_exp_full) {
      wheres += ' AND s.bond_exp = 0';
    }

    return { wheres, params, page, limit, offset };
  }

  static handleTraits(filters: ServantFilterRequest): { joins: string[]; wheres: string[]; params: any[] } {
    const traitJoins: string[] = [];
    const traitWheres: string[] = [];
    const params: any[] = [];

    // Servant traits filter
    if (filters.servant_traits && filters.servant_traits.length > 0) {
      const placeholders = filters.servant_traits.map(() => '?').join(',');
      traitWheres.push(`
        EXISTS (
          SELECT 1
          FROM servant_traits st2
          WHERE st2.servant_id = s.id
            AND st2.trait_id IN (${placeholders})
          GROUP BY st2.servant_id
          HAVING COUNT(DISTINCT st2.trait_id) = ?
        )
      `);
      params.push(...filters.servant_traits, filters.servant_traits.length);
    }

    // Skill traits filter
    if (filters.skill_traits && filters.skill_traits.length > 0) {
      const placeholders = filters.skill_traits.map(() => '?').join(',');
      traitWheres.push(`
        EXISTS (
          SELECT 1
          FROM skills sk2
          JOIN skill_traits skt2 ON sk2.id = skt2.skill_id
          WHERE sk2.servant_id = s.id
            AND skt2.trait_id IN (${placeholders})
          GROUP BY sk2.servant_id
          HAVING COUNT(DISTINCT skt2.trait_id) = ?
        )
      `);
      params.push(...filters.skill_traits, filters.skill_traits.length);
    }

    // NP traits filter
    if (filters.np_traits && filters.np_traits.length > 0) {
      const placeholders = filters.np_traits.map(() => '?').join(',');
      traitWheres.push(`
        EXISTS (
          SELECT 1
          FROM noble_phantasms np2
          JOIN noble_phantasm_traits npt2 ON np2.id = npt2.noble_phantasm_id
          WHERE np2.servant_id = s.id
            AND npt2.trait_id IN (${placeholders})
          GROUP BY np2.servant_id
          HAVING COUNT(DISTINCT npt2.trait_id) = ?
        )
      `);
      params.push(...filters.np_traits, filters.np_traits.length);
    }

    // All traits filter (servant OR skill OR NP)
    if (filters.all_traits && filters.all_traits.length > 0) {
      const placeholders = filters.all_traits.map(() => '?').join(',');

      traitWheres.push(`
        EXISTS (
          SELECT 1
          FROM (
            SELECT st2.servant_id, st2.trait_id
            FROM servant_traits st2
            UNION ALL
            SELECT sk2.servant_id, skt2.trait_id
            FROM skills sk2
            JOIN skill_traits skt2 ON sk2.id = skt2.skill_id
            UNION ALL
            SELECT np2.servant_id, npt2.trait_id
            FROM noble_phantasms np2
            JOIN noble_phantasm_traits npt2 ON np2.id = npt2.noble_phantasm_id
          ) t
          WHERE t.servant_id = s.id
            AND t.trait_id IN (${placeholders})
          GROUP BY t.servant_id
          HAVING COUNT(DISTINCT t.trait_id) = ?
        )
      `);
      params.push(...filters.all_traits, filters.all_traits.length);
    }

    return { joins: traitJoins, wheres: traitWheres, params };
  }
}