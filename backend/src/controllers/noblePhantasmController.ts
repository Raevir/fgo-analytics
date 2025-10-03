import { Request, Response } from 'express';
import { NoblePhantasmService } from '../services/noblePhantasmService';

export class NoblePhantasmController {
  private noblePhantasmService: NoblePhantasmService;

  constructor() {
    this.noblePhantasmService = new NoblePhantasmService();
  }

  // Get all traits
  async getNoblePhantasms(_req: Request, res: Response): Promise<void> {
    try {
      const traits = await this.noblePhantasmService.getNoblePhantasms();
      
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
