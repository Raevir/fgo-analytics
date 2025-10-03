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
      }

      const traits = await this.traitService.getTraitsUseCount(junction);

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
}
