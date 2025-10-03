import { Router } from 'express';
import { SkillController } from '../controllers/skillController';

const router = Router();
const skillController = new SkillController();

// GET /api/skills - Get all available skills
router.get('/', skillController.getSkills.bind(skillController));

export default router;
