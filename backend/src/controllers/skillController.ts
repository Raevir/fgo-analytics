import { Request, Response } from 'express';
import { SkillService } from '../services/skillService';

export class SkillController {
  private skillService: SkillService;

  constructor() {
		this.skillService = new SkillService();
  }

  // Get all skills
  async getSkills(_req: Request, res: Response): Promise<void> {
    try {
      const skills = await this.skillService.getSkills();
      
      res.json({
        success: true,
        data: skills
      });
    } catch (error) {
      console.error('Error getting skills:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
