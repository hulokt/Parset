import { describe, expect, it } from 'vitest';
import { asText, between, cleanLine, linesOf, merge, mineToSend } from './notes';
import { cleanShape, inParts, touches } from './shapes';

const line = (id, more = {}) => ({ id: `line-${id}`, pos: id, v: 1, by: 'user-a', kind: 'text', text: `t${id}`, ...more });
describe('shared notes', () => {
  it('ends the same in any order', () => {
    const edits = [line(1), line(2), line(1, { v: 2, by: 'user-b', text: 'b' }), line(1, { v: 2, by: 'user-a', text: 'a' }), line(2, { v: 3, gone: true })].map(cleanLine);
    const one = merge({}, edits), two = [...edits].reverse().reduce((page, edit) => merge(page, [edit]), {});
    expect(one).toEqual(two); expect(linesOf(one).map(item => item.text)).toEqual(['b']);
  });
  it('an old version never comes back', () => { const page = merge({}, [cleanLine(line(1, { v: 4, gone: true }))]); expect(merge(page, [cleanLine(line(1, { v: 3 }))])).toBe(page); });
  it('puts a line between two others', () => { expect(between(1, 2)).toBe(1.5); expect(between(3, undefined)).toBe(4); expect(between(undefined, 3)).toBe(2); });
  it('sends work of people who left only once', () => {
    const page = merge({}, [cleanLine(line(1)), cleanLine(line(2, { by: 'user-gone' }))]), here = new Set(['user-a', 'user-b']);
    expect(mineToSend(page, 'user-a', here, true)).toHaveLength(2); expect(mineToSend(page, 'user-a', here, false)).toHaveLength(1);
  });
  it('refuses what is not a line', () => { expect(cleanLine({ id: 'x' })).toBeNull(); expect(cleanLine(line(1, { text: 'x'.repeat(9999) })).text).toHaveLength(1200); });
  it('copies as plain text', () => expect(asText(merge({}, [line(1, { kind: 'head', text: 'Question 1' }), line(2, { kind: 'item', text: 'divide' })].map(cleanLine)))).toBe('Question 1\n- divide'));
});
describe('whiteboard shapes', () => {
  const shape = (t, p, more) => cleanShape({ id: 'shape-1', q: 0, t, p, w: 3, ...more });
  it('refuses what it does not know', () => { expect(shape('image', [0, 0, 1, 1])).toBeNull(); expect(shape('pen', [0, 0, 1])).toBeNull(); expect(shape('text', [0, 0], { s: '  ' })).toBeNull(); expect(shape('line', [0, 0, 9, 9], { c: 'url(x)' }).c).toBe(''); });
  it('the eraser finds a line, a box edge and a circle, not the empty middle', () => {
    expect(touches(shape('line', [0, 0, 100, 0]), 50, 4, 6)).toBe(true); expect(touches(shape('rect', [0, 0, 100, 100]), 50, 50, 6)).toBe(false);
    expect(touches(shape('rect', [0, 0, 100, 100]), 50, 100, 6)).toBe(true); expect(touches(shape('ellipse', [0, 0, 100, 100]), 50, 2, 6)).toBe(true); expect(touches(shape('ellipse', [0, 0, 100, 100]), 50, 50, 6)).toBe(false);
  });
  it('splits a big board into messages', () => { const parts = inParts(Array.from({ length: 30 }, (_, i) => ({ i, s: 'x'.repeat(9000) }))); expect(parts.length).toBeGreaterThan(2); expect(parts.flat()).toHaveLength(30); });
});
