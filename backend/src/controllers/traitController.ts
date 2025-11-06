import { Request, Response } from 'express';
import { TraitService } from '../services/traitService';
import { VALID_JUNCTIONS } from '../../../shared/constants/traits';

export class TraitController {
  private traitService: TraitService;

  constructor() {
    this.traitService = new TraitService();
  }

  // Get all traits
  async getTraits(_req: Request, res: Response): Promise<void> {
    try {
      const traits = await this.traitService.getTraits();

      res.json({
        success: true,
        data: traits
      });
    } catch (error) {
      console.error('Error getting traits:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Get all traits with joint use count
  async getTraitsUseCount(req: Request, res: Response): Promise<void> {
    try {
      const junction = req.params.junction;

      if (!VALID_JUNCTIONS.includes(junction)) {
        res.status(400).json({
          success: false,
          message: 'Not a valid junction table'
        });
        return;
      }

      const traits = junction === 'all_traits' 
        ? await this.traitService.getTraits() 
        : await this.traitService.getTraitsUseCount(junction);
   
      res.json({
        success: true,
        data: traits
      });
    } catch (error) {
      console.error('Error getting traits:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Get trait by ID
  async getTraitById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid trait ID'
        });
        return;
      }

      const trait = await this.traitService.getTraitById(id);

      res.json({
        success: true,
        data: trait
      });
    } catch (error) {
      console.error('Error getting trait:', error);
      if (error instanceof Error && error.message === 'Trait not found') {
        res.status(404).json({
          success: false,
          message: 'Trait not found'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  // Create new trait
  async createTrait(req: Request, res: Response): Promise<void> {
    try {
      const traitData = req.body;

      if (!traitData.name_en) {
        res.status(400).json({
          success: false,
          message: 'Trait name (English) is required'
        });
        return;
      }

      const trait = await this.traitService.createTrait(traitData);

      res.status(201).json({
        success: true,
        data: trait,
        message: 'Trait created successfully'
      });
    } catch (error) {
      console.error('Error creating trait:', error);
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({
          success: false,
          message: 'A trait with this name already exists'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  // Update trait
  async updateTrait(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);
      const traitData = req.body;

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid trait ID'
        });
        return;
      }

      const trait = await this.traitService.updateTrait(id, traitData);

      res.json({
        success: true,
        data: trait,
        message: 'Trait updated successfully'
      });
    } catch (error) {
      console.error('Error updating trait:', error);
      if (error instanceof Error && error.message === 'Trait not found') {
        res.status(404).json({
          success: false,
          message: 'Trait not found'
        });
      } else if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({
          success: false,
          message: 'A trait with this name already exists'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  // Delete trait
  async deleteTrait(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id);

      if (isNaN(id)) {
        res.status(400).json({
          success: false,
          message: 'Invalid trait ID'
        });
        return;
      }

      await this.traitService.deleteTrait(id);

      res.json({
        success: true,
        message: 'Trait deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting trait:', error);
      if (error instanceof Error && error.message === 'Trait not found') {
        res.status(404).json({
          success: false,
          message: 'Trait not found'
        });
      } else if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        res.status(409).json({
          success: false,
          message: 'Cannot delete trait as it is being used by other entities'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }
}
