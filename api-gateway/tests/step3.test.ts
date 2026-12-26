import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/env';
import { AgentTask } from '../src/models/AgentTask';
import { Approval } from '../src/models/Approval';
import { TaskEvent } from '../src/models/TaskEvent';
import { User, UserRole } from '../src/models/User';
import * as agentClient from '../src/services/agentClient.service';
import { routePubSubMessage } from '../src/socket';

async function createUser(email: string, role: UserRole) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  return User.create({
    name: `Test ${role}`,
    email,
    phone: '+91-9810000000',
    role,
    passwordHash,
    isActive: true,
  });
}

function signToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '24h',
  });
}

describe('RetailMind API Gateway — Step 3 Governance & Tasks Tests', () => {
  it('13. Staff, customer and owner cannot approve; manager can approve', async () => {
    const staff = await createUser('s3@retailmind.test', 'staff');
    const customer = await createUser('c3@retailmind.test', 'customer');
    const owner = await createUser('o3@retailmind.test', 'owner');
    const manager = await createUser('m3@retailmind.test', 'manager');

    const task = await AgentTask.create({
      userId: staff._id,
      userRole: 'staff',
      idempotencyKey: 'appr-test-1',
      text: 'Run a test action of Rs. 3500',
      status: 'AWAITING_APPROVAL',
    });

    const approval = await Approval.create({
      taskId: task._id,
      requestedBy: staff._id,
      agent: 'system_check',
      actionType: 'test_notification_action',
      valuePaise: 350000,
      status: 'pending',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const resumeSpy = jest
      .spyOn(agentClient, 'triggerApprovalResume')
      .mockResolvedValue(undefined);

    for (const u of [staff, customer, owner]) {
      const tok = signToken(u._id.toString(), u.role);
      const res = await request(app)
        .post(`/api/v1/approvals/${approval._id.toString()}/approve`)
        .set('Authorization', `Bearer ${tok}`);
      expect(res.status).toBe(403);
    }

    const mgrToken = signToken(manager._id.toString(), 'manager');
    const okRes = await request(app)
      .post(`/api/v1/approvals/${approval._id.toString()}/approve`)
      .set('Authorization', `Bearer ${mgrToken}`);

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.approval.status).toBe('approved');
    resumeSpy.mockRestore();
  });

  it('14. A user cannot read or receive another user’s task events', async () => {
    const staff1 = await createUser('staff1@retailmind.test', 'staff');
    const staff2 = await createUser('staff2@retailmind.test', 'staff');

    const task = await AgentTask.create({
      userId: staff1._id,
      userRole: 'staff',
      idempotencyKey: 'priv-1',
      text: 'Run a system check',
      status: 'COMPLETED',
    });

    await TaskEvent.create({
      taskId: task._id,
      userId: staff1._id,
      sequence: 1,
      type: 'task_received',
      status: 'RECEIVED',
      summary: 'Received',
    });

    const staff2Token = signToken(staff2._id.toString(), 'staff');
    const taskRes = await request(app)
      .get(`/api/v1/tasks/${task._id.toString()}`)
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(taskRes.status).toBe(403);

    const evRes = await request(app)
      .get(`/api/v1/tasks/${task._id.toString()}/events?after=0`)
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(evRes.status).toBe(403);

    // Socket.IO room routing emits task:event only to task owner's user room
    const emitMock = jest.fn();
    const toMock = jest.fn(() => ({ emit: emitMock }));
    const fakeIo = { to: toMock } as unknown as Parameters<typeof routePubSubMessage>[0];

    routePubSubMessage(fakeIo, {
      channel: 'task:event',
      userId: staff1._id.toString(),
      payload: { taskId: task._id.toString(), sequence: 1 },
    });
    expect(toMock).toHaveBeenCalledWith(`user:${staff1._id.toString()}`);
    expect(toMock).not.toHaveBeenCalledWith(`user:${staff2._id.toString()}`);

    // Approval events go only to role:manager
    routePubSubMessage(fakeIo, {
      channel: 'approval:created',
      payload: { id: 'a1' },
    });
    expect(toMock).toHaveBeenCalledWith('role:manager');
  });
});
