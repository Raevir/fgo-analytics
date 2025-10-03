import { Router } from 'express';
import { ClassController } from '../controllers/classController';

const router = Router();
const classController = new ClassController();

// GET /api/classes - Get all available classes
router.get('/', classController.getClasses.bind(classController));


export default router;