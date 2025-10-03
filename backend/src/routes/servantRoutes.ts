import { Router } from 'express';
import { ServantController } from '../controllers/servantController';

const router = Router();
const servantController = new ServantController();

// GET /api/servants - Get all servants with filtering and pagination
router.get('/', servantController.getServants.bind(servantController));

// GET /api/servants/:id - Get servant by ID
router.get('/:id', servantController.getServantById.bind(servantController));

// POST /api/servants - Create new servant
router.post('/', servantController.createServant.bind(servantController));

// PATCH /api/servants/:id - Update servant
router.patch('/:id', servantController.updateServant.bind(servantController));

// DELETE /api/servants/:id - Delete servant
router.delete('/:id', servantController.deleteServant.bind(servantController));

export default router;
