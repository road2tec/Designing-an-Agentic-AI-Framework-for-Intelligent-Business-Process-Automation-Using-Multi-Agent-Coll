import { Router } from 'express';
import * as agentController from '../controllers/agent.controller';
import { authenticate } from '../middleware/auth';
import { requireRoles } from '../middleware/roles';

const router = Router();

router.use(authenticate);
router.use(requireRoles('staff', 'manager', 'owner'));

router.get('/', agentController.listAgents);

export default router;
