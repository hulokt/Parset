import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter, AlignLeft, AlignRight, Bold, ChevronDown, Highlighter, Italic, Link2, List, ListOrdered, Maximize2, Palette, Redo2, Eraser,
  Strikethrough, Underline, Undo2,
} from './icons';
import { Menu, MenuItem, Popover, PopoverClose, Dialog } from './overlays';
import WarmTooltip, { WarmTooltipGroup } from './WarmTooltip';
import './noteField.css';

const MARKS = [['bold', 'Bold', Bold], ['italic', 'Italic', Italic], ['underline', 'Underline', Underline], ['strikeThrough', 'Strikethrough', Strikethrough]];
const LISTS = [['insertUnorderedList', 'Bulleted list', List], ['insertOrderedList', 'Numbered list', ListOrdered]];
const ALIGN = [['justifyLeft', 'Align left', AlignLeft], ['justifyCenter', 'Align center', AlignCenter], ['justifyRight', 'Align right', AlignRight]];
const STYLES = [['p', 'Text'], ['h2', 'Title'], ['h3', 'Heading'], ['blockquote', 'Quote'], ['pre', 'Code']];
const INKS = [['Default', null], ['Blue', '#4a76f0'], ['Green', '#1f9d75'], ['Red', '#d9455f'], ['Orange', '#cf7a16'], ['Purple', '#8c66dd'], ['Gray', '#7b8494']];
const PENS = [['None', 'transparent'], ['Yellow', '#ffe27a'], ['Green', '#a9ebcb'], ['Blue', '#b9d2ff'], ['Pink', '#ffc4d3'], ['Orange', '#ffd2a1']];
const isBlank = html => !html || !html.replace(/<(?!li|img)[^>]*>|&nbsp;|\u200b/g, '').trim();

// The browser itself handles these keys inside the note.
const APPLE = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const KEYS = { Bold: 'B', Italic: 'I', Underline: 'U', Undo: 'Z' };
const Hint = ({ label, children, ...props }) => <WarmTooltip content={label} shortcut={KEYS[label] && (APPLE ? `⌘${KEYS[label]}` : `Ctrl ${KEYS[label]}`)} surfaceColor="var(--ps-inverse)" inkColor="var(--ps-on-inverse)" {...props}>{children}</WarmTooltip>;
const Tool = ({ label, icon: Icon, active, ...props }) => <Hint label={label}><button type="button" className="note-tool" aria-label={label} aria-pressed={active} onMouseDown={event => event.preventDefault()} {...props}><Icon aria-hidden="true" /></button></Hint>;
const Swatches = ({ label, colors, onPick }) => <div className="note-swatches" role="group" aria-label={label}>{colors.map(([name, color]) => <PopoverClose asChild key={name}><button type="button" aria-label={name} title={name} style={{ '--c': color ?? 'var(--ps-ink)' }} data-none={color === 'transparent' || undefined} onClick={() => onPick(color)} /></PopoverClose>)}</div>;

/** The day's note: a roomy page with formatting always in view. `onExpand` adds a full-size button. */
export function NoteEditor({ value, onChange, label, placeholder, onExpand, autoFocus }) {
  const editor = useRef(null), range = useRef(null);
  const [active, setActive] = useState({ block: 'p' });
  const [href, setHref] = useState(null), [palette, setPalette] = useState(null);

  // Never rewrite the text under the student's cursor.
  useEffect(() => {
    if (editor.current && document.activeElement !== editor.current && editor.current.innerHTML !== (value || '')) editor.current.innerHTML = value || '';
  }, [value]);
  useEffect(() => { if (autoFocus) editor.current?.focus(); }, [autoFocus]);

  const emit = () => onChange(editor.current.innerHTML);
  const remember = () => { const selection = getSelection(); if (selection.rangeCount && editor.current.contains(selection.anchorNode)) range.current = selection.getRangeAt(0).cloneRange(); };
  const refresh = () => {
    remember();
    const block = String(document.queryCommandValue?.('formatBlock') || 'p').toLowerCase();
    setActive({ block: STYLES.some(([tag]) => tag === block) ? block : 'p', ...Object.fromEntries([...MARKS, ...LISTS, ...ALIGN].map(([command]) => [command, document.queryCommandState?.(command)])) });
  };
  const restore = () => {
    editor.current.focus({ preventScroll: true });
    if (range.current && editor.current.contains(range.current.startContainer)) { const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range.current); }
  };
  const run = (command, argument, css) => { restore(); document.execCommand('styleWithCSS', false, Boolean(css)); document.execCommand(command, false, argument); emit(); refresh(); };
  const paint = (command, color) => color ? run(command, color, true) : run(command, getComputedStyle(editor.current).color, true);
  const addLink = () => {
    const url = href.trim(), address = url && (/^https?:\/\//i.test(url) ? url : `https://${url}`);
    setHref(null);
    restore();
    if (!address) return;
    if (range.current && !range.current.collapsed) document.execCommand('createLink', false, address);
    else { const link = document.createElement('a'); link.href = address; link.textContent = url; document.execCommand('insertHTML', false, link.outerHTML); }
    emit();
  };

  return <div className="note-field">
    <div className="note-field__tools" role="toolbar" aria-label="Formatting"><WarmTooltipGroup>
      {href != null ? <><input autoFocus aria-label="Link address" placeholder="Paste a link" value={href} onChange={event => setHref(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addLink(); } if (event.key === 'Escape') { event.stopPropagation(); setHref(null); restore(); } }} /><button type="button" className="note-field__add" onClick={addLink}>Add link</button></> : <>
        <Menu align="start" trigger={<button type="button" className="note-tool note-tool--style" aria-label="Text style">{STYLES.find(([tag]) => tag === active.block)[1]}<ChevronDown aria-hidden="true" /></button>}>{STYLES.map(([tag, name]) => <MenuItem key={tag} onSelect={() => setTimeout(() => run('formatBlock', tag))}><span className="note-style" data-tag={tag}>{name}</span></MenuItem>)}</Menu>
        <span className="note-field__group">{MARKS.map(([command, name, Icon]) => <Tool key={command} label={name} icon={Icon} active={Boolean(active[command])} onClick={() => run(command)} />)}</span>
        <span className="note-field__group"><Hint label="Text color" disabled={palette === 'ink'}><Popover align="start" label="Text color" open={palette === 'ink'} onOpenChange={open => setPalette(open ? 'ink' : null)} trigger={<button type="button" className="note-tool" aria-label="Text color" onMouseDown={remember}><Palette aria-hidden="true" /></button>}><Swatches label="Text color" colors={INKS} onPick={color => setTimeout(() => paint('foreColor', color))} /></Popover></Hint>
          <Hint label="Highlight" disabled={palette === 'pen'}><Popover align="start" label="Highlight" open={palette === 'pen'} onOpenChange={open => setPalette(open ? 'pen' : null)} trigger={<button type="button" className="note-tool" aria-label="Highlight" onMouseDown={remember}><Highlighter aria-hidden="true" /></button>}><Swatches label="Highlight" colors={PENS} onPick={color => setTimeout(() => run('hiliteColor', color, true))} /></Popover></Hint></span>
        <span className="note-field__group">{[...LISTS, ...ALIGN].map(([command, name, Icon]) => <Tool key={command} label={name} icon={Icon} active={Boolean(active[command])} onClick={() => run(command)} />)}</span>
        <span className="note-field__group"><Tool label="Add link" icon={Link2} onClick={() => { remember(); setHref(''); }} /><Tool label="Clear formatting" icon={Eraser} onClick={() => run('removeFormat')} /><Tool label="Undo" icon={Undo2} onClick={() => run('undo')} /><Tool label="Redo" icon={Redo2} onClick={() => run('redo')} />
          {onExpand && <Tool label="Open full size" icon={Maximize2} onClick={onExpand} />}</span></>}
    </WarmTooltipGroup></div>
    <div ref={editor} className="note-field__text" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} data-placeholder={placeholder} data-empty={isBlank(value) || undefined}
      onInput={emit} onKeyUp={refresh} onMouseUp={refresh} onBlur={remember}
      onKeyDown={event => { if (event.key === 'Tab' && (active.insertUnorderedList || active.insertOrderedList)) { event.preventDefault(); run(event.shiftKey ? 'outdent' : 'indent'); } }}
      onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); }} />
  </div>;
}

export default function NoteField({ title, ...props }) {
  const [large, setLarge] = useState(false);
  return <><NoteEditor {...props} onExpand={() => setLarge(true)} />
    <Dialog open={large} onOpenChange={setLarge} title={title || props.label} width={920} className="note-dialog">{large && <NoteEditor {...props} autoFocus />}</Dialog></>;
}
