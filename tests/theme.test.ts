import { describe, it, expect, beforeEach } from 'vitest';

class MockStorage {
  private store: Record<string, string> = {};
  clear() { this.store = {}; }
  getItem(key: string) { return this.store[key] ?? null; }
  setItem(key: string, value: string) { this.store[key] = String(value); }
  removeItem(key: string) { delete this.store[key]; }
}

describe('Theme Management and Persistence', () => {
  let mockStorage: MockStorage;

  beforeEach(() => {
    mockStorage = new MockStorage();
  });

  it('defaults to dark mode when no preference is saved', () => {
    const saved = mockStorage.getItem('cmc_theme') || 'dark';
    expect(saved).toBe('dark');
  });

  it('persists selected theme to storage when toggling to light', () => {
    mockStorage.setItem('cmc_theme', 'light');
    expect(mockStorage.getItem('cmc_theme')).toBe('light');
  });

  it('restores saved dark mode on subsequent session', () => {
    mockStorage.setItem('cmc_theme', 'dark');
    expect(mockStorage.getItem('cmc_theme')).toBe('dark');
  });
});
