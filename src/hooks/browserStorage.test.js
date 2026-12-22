import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { applyTheme, getThemePreference, setThemePreference } from '../app/theme';
import { useQuizQuestionTiming } from './useQuizQuestionTiming';
import useTheme from './useTheme';

vi.mock('../lib/supabaseClient', () => ({ supabase: { rpc: async () => ({ data: [] }) } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it('reads the previous theme, updates subscribers and clears both keys when following the device', () => {
  localStorage.setItem('pesco:theme', 'dark');
  applyTheme();
  const { result } = renderHook(() => useTheme());
  expect(result.current).toBe('dark');
  act(() => setThemePreference('light'));
  expect(localStorage.getItem('parset:theme')).toBe('light');
  expect(result.current).toBe('light');
  act(() => setThemePreference('system'));
  expect(getThemePreference()).toBe('system');
  expect(localStorage.getItem('pesco:theme')).toBeNull();
  expect(localStorage.getItem('parset:theme')).toBeNull();
});

it('falls back to the device if the browser blocks storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(getThemePreference()).toBe('system');
});

it('shares the lock with older tabs and restores each question’s longest offline checkpoint', async () => {
  const request = vi.fn((_name, _options, run) => run());
  vi.stubGlobal('navigator', { locks: { request } });
  const legacy = 'pesco:question-timing:quiz1', current = 'parset:question-timing:quiz1';
  const row = (position, active_ms, visits = 1) => ({ position, active_ms, visits });
  localStorage.setItem(legacy, JSON.stringify([row(0, 5000), row(1, 1000), row(2, 3000, 2)]));
  localStorage.setItem(current, JSON.stringify([row(0, 2000), row(1, 4000), row(2, 3000)]));
  const { result } = renderHook(() => useQuizQuestionTiming('quiz1', 0, false));
  expect(request.mock.calls[0][0]).toBe(legacy);
  await waitFor(() => expect(JSON.parse(localStorage.getItem(current))).toEqual([
    row(0, 5000), row(1, 4000), row(2, 3000, 2),
  ]));
  expect(result.current.withQuestionTimes([{}, {}, {}]).map(item => item.timeSpent)).toEqual([5, 4, 3]);
});
