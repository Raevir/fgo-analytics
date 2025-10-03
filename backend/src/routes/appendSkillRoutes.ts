import { Router } from 'express';
import { AppendSkillController } from '../controllers/appendSkillController';

const router = Router();
const appendSkillController = new AppendSkillController();

// GET /api/append_skills - Get all available append skills
router.get('/', appendSkillController.getAppendSkills.bind(appendSkillController));

// GET /api/append_skills/servants - Get all servants' append skills
router.get('/servants', appendSkillController.getAppendSkillsServants.bind(appendSkillController));

export default router;
