import { beforeEach, describe, expect, it } from 'vitest';
import { clearReturnTo, rememberReturnTo, returnTo, safePath } from './returnTo';

describe('returning to the page someone asked for', () => {
  beforeEach(clearReturnTo);
  it('goes Home when nothing was asked for', () => { expect(returnTo()).toBe('/today'); });
  it('keeps the path, search and hash', () => { rememberReturnTo('/history/22?question=4#top'); expect(returnTo()).toBe('/history/22?question=4#top'); });
  it.each(['https://evil.example/today', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/today/../../x', '/login', '/homepage', '/today\nx', null])('refuses %s', path => {
    expect(safePath(path)).toBeNull(); rememberReturnTo(path); expect(returnTo()).toBe('/today');
  });
});
