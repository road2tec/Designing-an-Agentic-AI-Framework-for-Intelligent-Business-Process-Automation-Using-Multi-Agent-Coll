import { NextFunction, Request, Response } from 'express';
import * as agentClient from '../services/agentClient.service';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';

export async function listAgents(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const agents = await agentClient.fetchAgentsFromAgentService();
    sendSuccess(res, 200, { agents });
  } catch {
    next(
      new AppError(
        503,
        'AGENT_SERVICE_UNAVAILABLE',
        'Agent service is unavailable right now.',
      ),
    );
  }
}
