import { Request, Response } from 'express';
import { ServantService } from '../services/servantService';
import { ServantFilters, Servant } from '../types';

export class ServantController {
  private servantService: ServantService;

  constructor() {
    this.servantService = new ServantService();
  }

  // Get all servants with filtering and pagination
  async getServants(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const filters: ServantFilters = {
        class: req.query.class as string,
        rarity: req.query.rarity ? parseInt(req.query.rarity as string) : undefined,
        min_level: req.query.min_level ? parseInt(req.query.min_level as string) : undefined,
        max_level: req.query.max_level ? parseInt(req.query.max_level as string) : undefined,
        traits: req.query.traits ? (req.query.traits as string).split(',') : undefined,
        search: req.query.search as string
      };

      const result = await this.servantService.getServants(filters, { page, limit });
      
      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      console.error('Error getting servants:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Get servant by ID
  async getServantById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid servant ID'
        });
        return;
      }

      const servant = await this.servantService.getServantById(id);
      
      if (!servant) {
        res.status(404).json({
          success: false,
          message: 'Servant not found'
        });
        return;
      }

      res.json({
        success: true,
        data: servant
      });
    } catch (error) {
      console.error('Error getting servant by ID:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Create new servant
  async createServant(req: Request, res: Response): Promise<void> {
    try {
      const servantData: Servant = req.body;

      // Validate required fields
      if (!servantData.external_id || !servantData.name_en || !servantData.class || servantData.rarity === undefined) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: external_id, name_en, class, rarity'
        });
        return;
      }

      // Validate rarity range
      if (servantData.rarity < 1 || servantData.rarity > 5) {
        res.status(400).json({
          success: false,
          message: 'Rarity must be between 1 and 5'
        });
        return;
      }

      // Validate level ranges
      if (servantData.level && (servantData.level < 1 || servantData.level > 120)) {
        res.status(400).json({
          success: false,
          message: 'Level must be between 1 and 120'
        });
        return;
      }

      const servant = await this.servantService.createOrUpdateServant(null, servantData);
      
      res.status(201).json({
        success: true,
        message: 'Servant created successfully',
        data: servant
      });
    } catch (error) {
      console.error('Error creating servant:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Update servant
  async updateServant(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid servant ID'
        });
        return;
      }

      const updates: Servant = req.body;

      // Validate rarity range if provided
      if (updates.rarity !== undefined && (updates.rarity < 1 || updates.rarity > 5)) {
        res.status(400).json({
          success: false,
          message: 'Rarity must be between 1 and 5'
        });
        return;
      }

      // Validate level range if provided
      if (updates.level !== undefined && (updates.level < 1 || updates.level > 120)) {
        res.status(400).json({
          success: false,
          message: 'Level must be between 1 and 120'
        });
        return;
      }

      const servant = await this.servantService.createOrUpdateServant(id, updates);
      
      if (!servant) {
        res.status(404).json({
          success: false,
          message: 'Servant not found'
        });
        return;
      }

      res.json({
        success: true,
        message: 'Servant updated successfully',
        data: servant
      });
    } catch (error) {
      console.error('Error updating servant:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Delete servant
  async deleteServant(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid servant ID'
        });
        return;
      }

      const deleted = await this.servantService.deleteServant(id);
      
      if (!deleted) {
        res.status(404).json({
          success: false,
          message: 'Servant not found'
        });
        return;
      }

      res.json({
        success: true,
        message: 'Servant deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting servant:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
