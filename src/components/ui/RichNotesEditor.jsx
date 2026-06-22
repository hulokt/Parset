// Rich-text notes editor used when logging or editing questions.
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Bold, 
  Italic, 
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link,
  Code,
  Quote,
  Highlighter,
  Type,
  ChevronDown,
  Palette,
  Minus,
  Plus,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const FONT_PRESETS = [
  { label: 'X-Small', px: 11 },
  { label: 'Small', px: 13 },
  { label: 'Normal', px: 16 },
  { label: 'Large', px: 18 },
  { label: 'XL', px: 22 },
  { label: '2XL', px: 28 },
  { label: '3XL', px: 36 },
  { label: 'Display', px: 48 },
];

const HIGHLIGHT_RGB = new Set([
  'rgb(254, 240, 138)',
  'rgb(253, 224, 71)',
  'rgb(254, 249, 195)',
]);

function elementHasYellowHighlight(el) {
  if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
  const comp = window.getComputedStyle(el).backgroundColor;
  if (HIGHLIGHT_RGB.has(comp)) return true;
  const inline = (el.getAttribute('style') || '').toLowerCase().replace(/\s/g, '');
  return inline.includes('fef08a') || inline.includes('254,240,138');
}

const RichNotesEditor = ({
  value,
  onChange,
  placeholder,
  className,
  onPaste: onPasteExternal,
  /** `logger` — white field + neutral toolbar (e.g. Mistake Logger passage), matches plain inputs */
  variant = 'default',
  /** Short fixed-height shells (e.g. calendar daily notes) — fill parent, no tall min-height */
  compact = false,
}) => {
  const isLogger = variant === 'logger';
  const editorRef = useRef(null);
  /** Saved when opening font/color menus so applying a choice restores the text selection. */
  const savedRangeRef = useRef(null);
  const [showFontSize, setShowFontSize] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    insertUnorderedList: false,
    insertOrderedList: false,
    justifyLeft: false,
    justifyCenter: false,
    justifyRight: false,
    highlight: false,
  });

  const saveEditorSelection = () => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel?.rangeCount) return null;
    const r = sel.getRangeAt(0);
    if (!root.contains(r.commonAncestorContainer)) return null;
    return r.cloneRange();
  };

  const restoreEditorSelection = (range) => {
    if (!range) return false;
    const root = editorRef.current;
    if (!root) return false;
    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      root.focus({ preventScroll: true });
      return true;
    } catch {
      return false;
    }
  };

  const selectionHasHighlight = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel?.rangeCount) return false;
    let node = sel.anchorNode;
    if (node?.nodeType === Node.TEXT_NODE) node = node.parentElement;
    while (node && node !== root) {
      if (elementHasYellowHighlight(node)) return true;
      node = node.parentElement;
    }
    return false;
  }, []);

  const updateActiveFormats = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    const inEditor = root && sel?.anchorNode && root.contains(sel.anchorNode);
    const formats = {
      bold: inEditor && document.queryCommandState('bold'),
      italic: inEditor && document.queryCommandState('italic'),
      underline: inEditor && document.queryCommandState('underline'),
      strikeThrough: inEditor && document.queryCommandState('strikeThrough'),
      insertUnorderedList: inEditor && document.queryCommandState('insertUnorderedList'),
      insertOrderedList: inEditor && document.queryCommandState('insertOrderedList'),
      justifyLeft: inEditor && document.queryCommandState('justifyLeft'),
      justifyCenter: inEditor && document.queryCommandState('justifyCenter'),
      justifyRight: inEditor && document.queryCommandState('justifyRight'),
      highlight: inEditor && selectionHasHighlight(),
    };
    setActiveFormats(formats);
  }, [selectionHasHighlight]);

  /** Run on toolbar mousedown so the contenteditable selection is not cleared before the command. */
  const execToolbar = (command, val = null) => {
    document.execCommand(command, false, val);
    editorRef.current?.focus({ preventScroll: true });
    const content = editorRef.current?.innerHTML || '';
    onChange(content);
    updateActiveFormats();
  };

  const toolbarMouseDown = (run) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    run();
  };

  const handleInput = () => {
    const content = editorRef.current?.innerHTML || '';
    onChange(content);
    updateActiveFormats();
  };

  const handleKeyDown = (e) => {
    // Handle backspace for better list behavior
    if (e.key === 'Backspace') {
      const selection = window.getSelection();
      if (!selection.rangeCount) return;
      const range = selection.getRangeAt(0);

      // If at the start of a list item and it's empty, remove the list
      if (range.startOffset === 0 && range.endOffset === 0) {
        const listItem = range.startContainer.parentElement?.closest('li');
        if (listItem && listItem.textContent.trim() === '') {
          e.preventDefault();
          if (activeFormats.insertUnorderedList) {
            execToolbar('insertUnorderedList');
          } else if (activeFormats.insertOrderedList) {
            execToolbar('insertOrderedList');
          }
        }
      }
    }

    // Update active formats on arrow keys or selection changes
    setTimeout(updateActiveFormats, 10);
  };

  const handleClick = () => {
    updateActiveFormats();
  };

  const getFontSizePxAtAnchor = () => {
    const root = editorRef.current;
    if (!root) return 16;
    const sel = window.getSelection();
    if (!sel?.rangeCount) return 16;
    let node = sel.anchorNode;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    if (!node || !root.contains(node)) return 16;
    const px = parseFloat(window.getComputedStyle(node).fontSize);
    return Number.isFinite(px) ? Math.round(px) : 16;
  };

  const applyFontSizePxToSelection = (px) => {
    const root = editorRef.current;
    if (!root) return;
    const clamped = Math.min(72, Math.max(8, Math.round(px)));
    root.focus({ preventScroll: true });
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;

    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch (_) {}

    if (range.collapsed) {
      const span = document.createElement('span');
      span.style.fontSize = `${clamped}px`;
      const z = document.createTextNode('\u200b');
      span.appendChild(z);
      range.insertNode(span);
      range.setStart(z, 1);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      const original = range.cloneRange();
      const span = document.createElement('span');
      span.style.fontSize = `${clamped}px`;
      try {
        range.surroundContents(span);
      } catch {
        const contents = range.extractContents();
        while (contents.firstChild) span.appendChild(contents.firstChild);
        range.insertNode(span);
      }
      sel.removeAllRanges();
      // Keep the text selected (do not collapse). If surroundContents failed and we
      // inserted a span, selecting span contents is the closest consistent behavior.
      const nr = document.createRange();
      nr.selectNodeContents(span);
      sel.addRange(nr);
      // Best-effort: if the span ended up empty due to an edge case, restore.
      if (!nr.toString() && original.toString()) {
        sel.removeAllRanges();
        sel.addRange(original);
      }
    }
    handleInput();
    updateActiveFormats();
  };

  const nudgeFontSize = (delta) => {
    applyFontSizePxToSelection(getFontSizePxAtAnchor() + delta);
  };

  const unwrapIfBareSpan = (el) => {
    if (!el || el.tagName !== 'SPAN') return;
    const st = el.getAttribute('style');
    if (st && st.trim()) return;
    const p = el.parentNode;
    if (!p) return;
    while (el.firstChild) p.insertBefore(el.firstChild, el);
    p.removeChild(el);
  };

  const toggleHighlight = () => {
    const root = editorRef.current;
    if (!root) return;
    root.focus({ preventScroll: true });
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;

    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch (_) {}

    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    let found = null;
    while (node && node !== root) {
      if (elementHasYellowHighlight(node)) {
        found = node;
        break;
      }
      node = node.parentElement;
    }

    if (found) {
      found.style.backgroundColor = '';
      found.style.background = '';
      if (!found.getAttribute('style')?.trim()) found.removeAttribute('style');
      unwrapIfBareSpan(found);
      handleInput();
      updateActiveFormats();
      return;
    }

    document.execCommand('hiliteColor', false, '#fef08a');
    handleInput();
    updateActiveFormats();
  };

  const wrapSelectionWithCurlyQuotes = () => {
    const root = editorRef.current;
    if (!root) return;
    root.focus({ preventScroll: true });
    const sel = window.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;
    if (!range.toString()) return;

    const open = document.createTextNode('\u201C');
    const mid = range.extractContents();
    const close = document.createTextNode('\u201D');
    const frag = document.createDocumentFragment();
    frag.appendChild(open);
    frag.appendChild(mid);
    frag.appendChild(close);
    range.insertNode(frag);

    // Keep the quoted content selected.
    const nr = document.createRange();
    nr.setStartBefore(open);
    nr.setEndAfter(close);
    sel.removeAllRanges();
    sel.addRange(nr);
    handleInput();
    updateActiveFormats();
  };

  const handlePaste = (e) => {
    const clipboardData = e.clipboardData || window.clipboardData;
    // Let parent handle full-question pastes, images, etc.; skip default rich paste if prevented.
    if (typeof onPasteExternal === 'function') {
      onPasteExternal(e);
      if (e.defaultPrevented) return;
    }

    e.preventDefault();
    
    // Get pasted data
    const htmlData = clipboardData.getData('text/html');
    const plainTextData = clipboardData.getData('text/plain');
    
    // If there's HTML data, process it to remove background colors
    if (htmlData) {
      // Create a temporary div to process the HTML
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = htmlData;
      
      // Remove background colors and text colors from all elements
      const removeColors = (element) => {
        // Remove style attribute background-color, background, and color
        if (element.style) {
          element.style.backgroundColor = '';
          element.style.background = '';
          element.style.color = '';
        }
        
        // Remove color-related styles from style attribute if it exists
        if (element.getAttribute('style')) {
          let style = element.getAttribute('style');
          style = style.replace(/background-color\s*:\s*[^;]+;?/gi, '');
          style = style.replace(/background\s*:\s*[^;]+;?/gi, '');
          style = style.replace(/color\s*:\s*[^;]+;?/gi, '');
          style = style.trim();
          if (style && style !== ';') {
            element.setAttribute('style', style);
          } else {
            element.removeAttribute('style');
          }
        }
        
        // Remove color attribute if it exists
        if (element.hasAttribute('color')) {
          element.removeAttribute('color');
        }
        
        // Recursively process child elements
        Array.from(element.children).forEach(child => {
          removeColors(child);
        });
      };
      
      // Process all elements in the pasted content
      removeColors(tempDiv);
      
      // Get the cleaned HTML
      const cleanedHTML = tempDiv.innerHTML;
      
      // Insert the cleaned content
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        
        // Create a temporary container to insert the HTML
        const container = document.createElement('div');
        container.innerHTML = cleanedHTML;
        
        // Insert all nodes from the container
        const fragment = document.createDocumentFragment();
        while (container.firstChild) {
          fragment.appendChild(container.firstChild);
        }
        
        range.insertNode(fragment);
        
        // Move cursor to end of inserted content
        range.setStartAfter(fragment.lastChild || range.startContainer);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        // Fallback: use execCommand
        document.execCommand('insertHTML', false, cleanedHTML);
      }
    } else if (plainTextData) {
      // For plain text, just insert it directly
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(plainTextData);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        document.execCommand('insertText', false, plainTextData);
      }
    }
    
    // Trigger input event to update the value
    handleInput();
  };

  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  useEffect(() => {
    const onSelectionChange = () => {
      const root = editorRef.current;
      const sel = window.getSelection();
      if (!root || !sel?.anchorNode || !root.contains(sel.anchorNode)) return;
      updateActiveFormats();
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [updateActiveFormats]);

  const tbIdle = isLogger
    ? 'text-[var(--ink-soft)] hover:bg-[#F3F3F1]'
    : 'hover:bg-white dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300';
  const tbGhost = isLogger
    ? 'text-[var(--ink-soft)] hover:bg-[#F3F3F1]'
    : 'hover:bg-white dark:hover:bg-gray-700';

  /** Active format / alignment — logger uses ink chip so state reads clearly on white */
  const fmtToolbarActive = isLogger
    ? 'bg-[#1a1a1a] text-white shadow-sm ring-1 ring-inset ring-black/10 [&_svg]:stroke-white [&_svg]:text-white'
    : 'bg-blue-500 text-white shadow-sm [&_svg]:stroke-white [&_svg]:text-white';

  const colors = [
    { name: 'Red', value: '#ef4444' },
    { name: 'Orange', value: '#f97316' },
    { name: 'Yellow', value: '#eab308' },
    { name: 'Green', value: '#22c55e' },
    { name: 'Blue', value: '#3b82f6' },
    { name: 'Purple', value: '#a855f7' },
    { name: 'Pink', value: '#ec4899' },
    { name: 'Black', value: '#000000' },
  ];

  return (
    <div
      className={cn(
        'relative flex flex-col h-full',
        isLogger && 'border-0 bg-[#ffffff]',
        compact && 'min-h-0',
        className
      )}
    >
      {/* Toolbar */}
      <div
        className={cn(
          'flex flex-wrap items-center gap-0.5 border-b border-[var(--line)] p-1',
          isLogger ? 'bg-[#ffffff]' : 'bg-[var(--paper)]'
        )}
      >
        {/* Text Formatting — mousedown only so the editor selection is preserved */}
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('bold'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.bold ? fmtToolbarActive : tbIdle
          )}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('italic'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.italic 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('underline'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.underline 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Underline (Ctrl+U)"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('strikeThrough'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.strikeThrough 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-0.5"></div>

        {/* Font size: nudge by 1px + named presets (pixel-accurate) */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={toolbarMouseDown(() => nudgeFontSize(-1))}
            className={cn('p-1.5 rounded transition-colors', tbGhost)}
            title="Decrease font size (1px)"
          >
            <Minus className={cn('w-3.5 h-3.5', isLogger ? 'text-[var(--ink-soft)]' : 'text-gray-700 dark:text-gray-300')} />
          </button>
          <button
            type="button"
            onMouseDown={toolbarMouseDown(() => nudgeFontSize(1))}
            className={cn('p-1.5 rounded transition-colors', tbGhost)}
            title="Increase font size (1px)"
          >
            <Plus className={cn('w-3.5 h-3.5', isLogger ? 'text-[var(--ink-soft)]' : 'text-gray-700 dark:text-gray-300')} />
          </button>
        </div>
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowFontSize((prev) => {
                if (!prev) {
                  savedRangeRef.current = saveEditorSelection();
                  setShowColors(false);
                }
                return !prev;
              });
            }}
            className={cn('p-1.5 rounded transition-colors flex items-center gap-1', tbGhost)}
            title="Font size presets"
          >
            <Type className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
            <ChevronDown className="w-2.5 h-2.5 text-gray-700 dark:text-gray-300" />
          </button>
          {showFontSize && (
            <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50 min-w-[168px] max-h-[min(320px,70vh)] overflow-y-auto">
              {FONT_PRESETS.map((preset) => (
                <button
                  key={preset.px}
                  type="button"
                  onMouseDown={toolbarMouseDown(() => {
                    restoreEditorSelection(savedRangeRef.current);
                    applyFontSizePxToSelection(preset.px);
                    setShowFontSize(false);
                  })}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-blue-50 dark:hover:bg-gray-700 first:rounded-t-lg last:rounded-b-lg transition-colors font-medium flex justify-between gap-3"
                >
                  <span>{preset.label}</span>
                  <span className="text-xs text-gray-400 dark:text-gray-500 tabular-nums">{preset.px}px</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Text Color */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowColors((prev) => {
                if (!prev) {
                  savedRangeRef.current = saveEditorSelection();
                  setShowFontSize(false);
                }
                return !prev;
              });
            }}
            className={cn('p-1.5 rounded transition-colors flex items-center gap-1', tbGhost)}
            title="Text Color"
          >
            <Palette className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
            <ChevronDown className="w-2.5 h-2.5 text-gray-700 dark:text-gray-300" />
          </button>
          {showColors && (
            <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50 p-2 grid grid-cols-4 gap-1.5 min-w-[140px]">
              {colors.map(color => (
                <button
                  key={color.value}
                  type="button"
                  onMouseDown={toolbarMouseDown(() => {
                    restoreEditorSelection(savedRangeRef.current);
                    document.execCommand('foreColor', false, color.value);
                    editorRef.current?.focus({ preventScroll: true });
                    handleInput();
                    setShowColors(false);
                  })}
                  className="w-7 h-7 rounded-md border-2 border-gray-300 dark:border-gray-600 hover:scale-110 hover:shadow-lg transition-all"
                  style={{ backgroundColor: color.value }}
                  title={color.name}
                />
              ))}
            </div>
          )}
        </div>

        {/* Highlight — second click on highlighted text removes it */}
        <button
          type="button"
          onMouseDown={toolbarMouseDown(toggleHighlight)}
          className={cn(
            'p-1.5 rounded transition-colors',
            activeFormats.highlight ? fmtToolbarActive : tbGhost
          )}
          title="Highlight / remove highlight"
        >
          <Highlighter
            className={cn(
              'w-3.5 h-3.5',
              activeFormats.highlight ? 'text-white' : 'text-yellow-600 dark:text-yellow-400'
            )}
          />
        </button>

        <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-0.5"></div>

        {/* Lists */}
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('insertUnorderedList'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.insertUnorderedList 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('insertOrderedList'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.insertOrderedList 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-0.5"></div>

        {/* Alignment */}
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('justifyLeft'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.justifyLeft 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('justifyCenter'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.justifyCenter 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('justifyRight'))}
          className={cn(
            "p-1.5 rounded transition-all",
            activeFormats.justifyRight 
              ? fmtToolbarActive 
              : tbIdle
          )}
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-0.5"></div>

        {/* Other Features */}
        <button
          type="button"
          onMouseDown={toolbarMouseDown(wrapSelectionWithCurlyQuotes)}
          className={cn('p-1.5 rounded transition-colors', tbGhost)}
          title="Wrap selection in quotation marks"
        >
          <Quote className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => execToolbar('formatBlock', 'pre'))}
          className={cn('p-1.5 rounded transition-colors', tbGhost)}
          title="Code Block"
        >
          <Code className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
        </button>
        <button
          type="button"
          onMouseDown={toolbarMouseDown(() => {
            const url = prompt('Enter URL:');
            if (url) execToolbar('createLink', url);
          })}
          className={cn('p-1.5 rounded transition-colors', tbGhost)}
          title="Insert Link"
        >
          <Link className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
        </button>
      </div>

      {/* Editor */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        onMouseUp={updateActiveFormats}
        onPaste={handlePaste}
        onFocus={() => {
          updateActiveFormats();
        }}
        onBlur={() => {
          setTimeout(() => {
            setShowFontSize(false);
            setShowColors(false);
          }, 200);
        }}
        className={cn(
          'rich-notes-editor',
          isLogger && 'rich-notes-editor--logger',
          'flex-1 px-4 py-3 overflow-y-auto',
          isLogger
            ? '!bg-[#ffffff] text-[var(--ink)] dark:!bg-[#ffffff] dark:text-[var(--ink)]'
            : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100',
          'focus:outline-none',
          'text-base leading-relaxed',
          "[&_b]:font-bold",
          "[&_strong]:font-bold",
          "[&_i]:italic",
          "[&_em]:italic",
          "[&_u]:underline",
          "[&_strike]:line-through",
          "[&_ul]:list-disc [&_ul]:ml-6 [&_ul]:my-2",
          "[&_ol]:list-decimal [&_ol]:ml-6 [&_ol]:my-2",
          "[&_li]:my-1",
          isLogger
            ? '[&_blockquote]:border-l-4 [&_blockquote]:border-[var(--line)] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-2'
            : '[&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-2',
          isLogger
            ? '[&_pre]:!bg-[#f2f2f2] [&_pre]:p-2 [&_pre]:rounded [&_pre]:font-mono [&_pre]:text-xs [&_pre]:my-2'
            : '[&_pre]:bg-gray-100 [&_pre]:dark:bg-gray-900 [&_pre]:p-2 [&_pre]:rounded [&_pre]:font-mono [&_pre]:text-xs [&_pre]:my-2',
          "[&_a]:text-blue-600 [&_a]:dark:text-blue-400 [&_a]:underline"
        )}
        data-placeholder={placeholder || "Start typing..."}
        style={{
          minHeight: compact
            ? '0'
            : isLogger
              ? 'min(420px, 52vh)'
              : '400px',
        }}
      />

      <style>{`
        [contenteditable]:empty:before {
          content: attr(data-placeholder);
          color: #9ca3af;
          pointer-events: none;
          position: absolute;
        }
        .rich-notes-editor--logger[contenteditable]:empty:before {
          color: var(--muted) !important;
        }
        /* Text selection — faint slate, no color invert */
        .rich-notes-editor::selection,
        .rich-notes-editor *::selection {
          background-color: rgba(148, 163, 184, 0.35) !important;
          color: inherit !important;
        }
        /* Make italic and emphasis more visibly distinct */
        .rich-notes-editor i, .rich-notes-editor em {
          font-style: oblique 14deg;
          font-family: Georgia, Cambria, "Times New Roman", Times, serif;
        }
        .rich-notes-editor em { font-weight: 500; }
        /* Adjust colors subtly in light/dark for emphasis readability */
        .rich-notes-editor i, .rich-notes-editor em { color: inherit; }
        .dark .rich-notes-editor i, .dark .rich-notes-editor em { color: inherit; }
      `}</style>
    </div>
  );
};

export default RichNotesEditor;
