import { describe, expect, it } from 'vitest';
import { DEFAULT_LEVELS } from './levels';

describe('DEFAULT_LEVELS', () => {
  it('provides finite fallback levels for both boundaries', () => {
    expect(Number.isFinite(DEFAULT_LEVELS.vechtNapM)).toBe(true);
    expect(Number.isFinite(DEFAULT_LEVELS.arkNapM)).toBe(true);
  });
});
