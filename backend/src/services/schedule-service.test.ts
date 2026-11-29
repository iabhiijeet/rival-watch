import { describe, expect, it, vi } from 'vitest';

import type { Repositories } from '../repositories/index.js';
import { nextRunAt } from '../repositories/schedule-repository.js';
import type { TrackedPage } from '../shared/index.js';
import type { JobService } from './job-service.js';
import { ScheduleService } from './schedule-service.js';

const pageId = '11111111-1111-4111-8111-111111111111';
const scheduleId = '22222222-2222-4222-8222-222222222222';

function setup() {
  const claimDue = vi.fn().mockResolvedValue(null);
  const setEnabled = vi.fn().mockResolvedValue(undefined);
  const get = vi.fn();
  const enqueue = vi.fn().mockResolvedValue({ id: pageId });
  const repositories = {
    schedules: { claimDue, setEnabled },
    pages: { get },
  } as unknown as Repositories;
  const jobs = { enqueue } as unknown as JobService;
  return { service: new ScheduleService(repositories, jobs), claimDue, setEnabled, get, enqueue };
}

describe('ScheduleService.runDue', () => {
  it('does nothing when no schedule is due', async () => {
    const { service, enqueue } = setup();
    await expect(service.runDue()).resolves.toBe(0);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('enqueues an analysis run for each due, enabled page', async () => {
    const { service, claimDue, get, enqueue } = setup();
    claimDue
      .mockResolvedValueOnce({ id: scheduleId, pageId, intervalMinutes: 60, nextRunAt: new Date() })
      .mockResolvedValue(null);
    get.mockResolvedValue({ id: pageId, enabled: true } as TrackedPage);

    await expect(service.runDue()).resolves.toBe(1);
    expect(enqueue).toHaveBeenCalledWith({ kind: 'analysis', pageId });
  });

  it('pauses schedules whose page was disabled', async () => {
    const { service, claimDue, get, setEnabled, enqueue } = setup();
    claimDue
      .mockResolvedValueOnce({ id: scheduleId, pageId, intervalMinutes: 60, nextRunAt: new Date() })
      .mockResolvedValue(null);
    get.mockResolvedValue({ id: pageId, enabled: false } as TrackedPage);

    await expect(service.runDue()).resolves.toBe(0);
    expect(setEnabled).toHaveBeenCalledWith(scheduleId, false);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('advances the next run by the configured interval', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    expect(nextRunAt(now, 360)).toEqual(new Date('2026-01-01T06:00:00.000Z'));
  });
});
