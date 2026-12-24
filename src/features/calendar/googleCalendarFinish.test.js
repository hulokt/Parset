import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabaseClient', () => ({ supabase: { functions: { invoke } } }));
import { finishGoogleCalendar, googleCalendar } from './googleCalendar';

const RETURNED = '/calendar#googleCalendar=finish&gcState=the-state&gcCode=the-code';

describe('returning from Google', () => {
  beforeEach(() => {
    invoke.mockReset().mockResolvedValue({ data: { connected: true, authorizationUrl: 'https://accounts.google.com/x', browserKey: 'tab-key' }, error: null });
    sessionStorage.clear();
    window.history.replaceState(null, '', '/calendar');
  });

  it('finishes with the key this tab kept, once, and clears the address', async () => {
    await googleCalendar('connect');
    window.history.replaceState(null, '', RETURNED);
    await finishGoogleCalendar();
    expect(window.location.hash).toBe('');
    expect(sessionStorage.length).toBe(0);
    expect(invoke).toHaveBeenLastCalledWith('google-calendar', { body: { action: 'finish', state: 'the-state', code: 'the-code', browserKey: 'tab-key' } });
    expect(finishGoogleCalendar()).toBeNull();
  });

  it('sends nothing for a return this browser never started', async () => {
    window.history.replaceState(null, '', RETURNED);
    await expect(finishGoogleCalendar()).rejects.toThrow('could not be connected');
    expect(window.location.hash).toBe('');
    expect(invoke).not.toHaveBeenCalled();
  });
});
