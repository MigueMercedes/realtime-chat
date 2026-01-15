import { describe, it, expect } from 'vitest';
import { presenceService } from '../src/services/presence.service.js';

describe('Presence Service', () => {
  it('should have presence service methods', () => {
    expect(presenceService).toBeDefined();
    expect(typeof presenceService.updatePresence).toBe('function');
    expect(typeof presenceService.setOnline).toBe('function');
    expect(typeof presenceService.setOffline).toBe('function');
    expect(typeof presenceService.getPresence).toBe('function');
  });
});
