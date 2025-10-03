import { Request, Response } from 'express';
import { ClassService } from '../services/classService';


export class ClassController {
  private classService: ClassService;

  constructor() {
    this.classService = new ClassService();
  }

  // Get all classes
  async getClasses(_req: Request, res: Response): Promise<void> {
    try {
      const classes = await this.classService.getClasses();
      
      res.json({
        success: true,
        data: classes
      });
    } catch (error) {
      console.error('Error getting classes:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
