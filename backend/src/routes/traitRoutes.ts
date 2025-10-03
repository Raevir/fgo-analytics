import { Router } from 'express';
import { TraitController } from '../controllers/traitController';

const router = Router();
const traitController = new TraitController();

// GET /api/traits - Get all available traits
router.get('/', traitController.getTraits.bind(traitController));
router.get('/:junction', traitController.getTraitsUseCount.bind(traitController));

export default router;
