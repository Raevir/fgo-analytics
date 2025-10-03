import { Router } from 'express';
import { NoblePhantasmController } from '../controllers/noblePhantasmController';

const router = Router();
const noblePhantasmController = new NoblePhantasmController();

// GET /api/noble-phantasms - Get all available noble phantasms
router.get('/', noblePhantasmController.getNoblePhantasms.bind(noblePhantasmController));

export default router;
