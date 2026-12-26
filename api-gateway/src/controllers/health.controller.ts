import { Request, Response } from 'express';
import { checkMongoHealth } from '../config/db';
import { checkAgentHealth } from '../services/agentClient.service';

export async function getHealth(_req: Request, res: Response): Promise<Response> {
  const [mongodb, agentService] = await Promise.all([
    checkMongoHealth(),
    checkAgentHealth(),
  ]);

  const healthy = mongodb.status === 'up';
  const statusCode = healthy ? 200 : 503;

  return res.status(statusCode).json({
    success: healthy,
    data: {
      server: 'up',
      mongodb,
      agentService,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    meta: {},
  });
}
