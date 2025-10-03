import { Router } from 'express';
import { TraitController } from '../controllers/traitController';

const router = Router();
const traitController = new TraitController();

// GET /api/traits - Get all available traits
router.get('/', traitController.getTraits.bind(traitController));

// GET /api/traits/usage/:junction - Get traits with usage count
router.get('/usage/:junction', traitController.getTraitsUseCount.bind(traitController));

// POST /api/traits - Create new trait
router.post('/', traitController.createTrait.bind(traitController));

// GET /api/traits/:id - Get trait by ID
router.get('/:id', traitController.getTraitById.bind(traitController));

// PATCH /api/traits/:id - Update trait
router.patch('/:id', traitController.updateTrait.bind(traitController));

// DELETE /api/traits/:id - Delete trait
router.delete('/:id', traitController.deleteTrait.bind(traitController));

export default router;
