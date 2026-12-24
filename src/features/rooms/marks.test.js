import { describe, expect, it } from 'vitest';
import { wrapMark } from './marks';
import { callService, cleanCall } from './callLink';
import { cleanSettings, cleanState, paced } from './live';

describe('shared highlighting', () => {
  it('marks the same words across tags, and overlapping marks keep the text whole', () => {
    const root = document.createElement('div'); root.innerHTML = '<p>One <em>two</em> three</p><p>four</p>';
    wrapMark(root, [2, 9, 'pink']); wrapMark(root, [6, 14, 'blue'], { name: '@ben', color: '#0c7a5b' });
    expect(root.textContent).toBe('One two threefour');
    expect([...root.querySelectorAll('.quiz-passage-hl-pink')].map(mark => mark.textContent).join('')).toBe('e two t');
    expect([...root.querySelectorAll('.quiz-passage-hl-blue')].map(mark => mark.textContent).join('')).toBe('o threef');
  });
});

describe('what other browsers send', () => {
  it('is cut down to what a room understands', () => {
    expect(cleanState({ q: 'x', marks: [['passage', 1, 4, 'yellow'], ['body', 1, 4, 'yellow'], ['stem', 5, 2, 'pink'], ['stem', 1, 2, 'red']], crossed: ['A', 'Z'], voice: { id: '<b>' }, pick: 'B' })).toMatchObject({ q: -1, marks: [['passage', 1, 4, 'yellow']], crossed: ['A'], voice: null, pick: 'B' });
    expect(cleanSettings({ picks: 'all', seconds: 7, call: 'https://evil.test/zoom.us' })).toMatchObject({ picks: 'live', seconds: 0, call: null });
  });
  it('only accepts links to known meeting services', () => {
    expect(callService('us05web.zoom.us/j/123?pwd=a')).toBe('Zoom'); expect(cleanCall('meet.google.com/abc-defg-hij')).toBe('https://meet.google.com/abc-defg-hij');
    for (const bad of ['http://zoom.us/j/1', 'https://zoom.us.evil.test/j/1', 'https://notzoom.us/j/1', 'https://zoom.us@evil.test', 'javascript:alert(1)', '', null]) expect(callService(bad)).toBeNull();
  });
});

describe('sending', () => {
  it('goes out at once, then at a steady pace, ending on the last value', async () => {
    const sent = [], push = paced(value => sent.push(value));
    push(1, 40); push(2, 40); push(3, 40);
    expect(sent).toEqual([1]);
    await new Promise(done => setTimeout(done, 70));
    expect(sent).toEqual([1, 3]);
  });
});
