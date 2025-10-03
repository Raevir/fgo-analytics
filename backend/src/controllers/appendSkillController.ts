import { Request, Response } from 'express';
import { AppendSkillService } from '../services/appendSkillService';

export class AppendSkillController {
  private appendskillService: AppendSkillService;

  constructor() {
		this.appendskillService = new AppendSkillService();
  }

  // Get all append skills
  async getAppendSkills(_req: Request, res: Response): Promise<void> {
    try {
      const appendskills = await this.appendskillService.getAppendSkills();
      
      res.json({
        success: true,
        data: appendskills
      });
    } catch (error) {
      console.error('Error getting append skills:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getAppendSkillsServants(_req: Request, res: Response): Promise<void> {
    try {
      const appendskills = await this.appendskillService.getAppendSkillsServants();
      
      res.json({
        success: true,
        data: appendskills
      });
    } catch (error) {
      console.error('Error getting append skills:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
