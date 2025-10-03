import { Router } from 'express';
import servantRoutes from './servantRoutes';
import classRoutes from './classRoutes';
import traitRoutes from './traitRoutes';
import skillRoutes from './skillRoutes';
import appendSkillRoutes from './appendSkillRoutes';
import craftEssenceRoutes from './craftEssenceRoutes';
import noblePhantasmRoutes from './noblePhantasmRoutes';
import fileRoutes from './fileRoutes'

const router = Router();

// Mount all routes
router.use('/servants', servantRoutes);
router.use('/classes', classRoutes);
router.use('/traits', traitRoutes);
router.use('/skills', skillRoutes);
router.use('/append_skills', appendSkillRoutes);
router.use('/craft-essences', craftEssenceRoutes);
router.use('/noble-phantasms', noblePhantasmRoutes);
router.use('/media', fileRoutes);

export default router;