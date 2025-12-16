import { Router } from 'express';
import { ServantController } from '../controllers/servantController';

const router = Router();
const servantController = new ServantController();

// POST /api/servants - Get all servants with filtering
router.post('/', servantController.getServants.bind(servantController));

// POST /api/servants/bond-filter - Get servants with bond filters
router.post('/bond-filter', servantController.getServantsBondFilter.bind(servantController));

// POST /api/servants/create - Create new servant
router.post('/create', servantController.createServant.bind(servantController));

// GET /api/servants/:id - Get servant by ID
router.get('/:id', servantController.getServantById.bind(servantController));

// PATCH /api/servants/:id - Update servant
router.patch('/:id', servantController.updateServant.bind(servantController));

// DELETE /api/servants/:id - Delete servant
router.delete('/:id', servantController.deleteServant.bind(servantController));

export default router;
