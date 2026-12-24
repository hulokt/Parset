// Shared highlighting. Marks travel as character positions, so they land on the same words on any screen size.
import { HIGHLIGHT_CLASS } from '../../components/quiz/examParts';

/** The current selection as [start, end] within `root`, or null. */
export function selectionWithin(root) {
  const selection = window.getSelection();
  if (!root || !selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const before = document.createRange();
  before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length, end = start + range.toString().length;
  return end > start ? [start, end] : null;
}

/** Wraps characters start to end the way the quiz page does. Equations and drawings are left alone. */
export function wrapMark(root, [start, end, color], by) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  let seen = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const from = Math.max(0, start - seen), to = Math.min(node.length, end - seen);
    seen += node.length;
    if (from < to && node.data.slice(from, to).trim() && !node.parentElement.closest('math, svg')) hits.push([node, from, to]);
    if (seen >= end) break;
  }
  for (const [node, from, to] of hits) {
    const part = from ? node.splitText(from) : node;
    if (to - from < part.length) part.splitText(to - from);
    const mark = document.createElement('mark');
    mark.className = HIGHLIGHT_CLASS[color] ?? HIGHLIGHT_CLASS.yellow; if (by) { mark.title = by.name; mark.style.boxShadow = `inset 0 -2px ${by.color}`; }
    part.replaceWith(mark); mark.append(part);
  }
}
