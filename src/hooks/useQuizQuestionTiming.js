import { useCallback, useLayoutEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';

// This browser keeps a copy every few seconds. The server gets one only every few minutes,
// when the student leaves the page, and when the quiz is saved or finished.
const PERSIST_INTERVAL = 10_000;
const SERVER_INTERVAL = 3 * 60_000;

function mergeEntries(entries, incoming) {
  for (const row of incoming) {
    const existing = entries.get(row.position);
    if (!existing || row.active_ms > existing.active_ms ||
      (row.active_ms === existing.active_ms && row.visits >= existing.visits)) entries.set(row.position, row);
  }
}

// The examination clock is independent. Track this question only while the
// attempt owns the browser lock and the document is visible and focused.
export function useQuizQuestionTiming(quizKey, position, enabled) {
  const runtime = useRef(null);
  const selection = useRef({ position, enabled });

  useLayoutEffect(() => {
    if (!quizKey || !navigator.locks) return;
    const name = `parset:question-timing:${quizKey}`;
    const legacyName = `pesco:question-timing:${quizKey}`;
    const entries = new Map();
    let release;
    let disposed = false;
    let running = null;
    let viewedPosition = null;
    let ready = false;
    let dirty = false;
    let saving = null;
    let sentAt = Date.now();
    const sent = new Map();
    const lock = new AbortController();

    function mark() {
      if (!running) return;
      const now = performance.now();
      const entry = entries.get(running.position);
      entry.active_ms += Math.max(0, Math.floor(now - running.started));
      entry.last_viewed_at = new Date().toISOString();
      running.started = now;
      dirty = true;
    }

    function store() {
      mark();
      if (!ready || !dirty) return;
      dirty = false;
      try { localStorage.setItem(name, JSON.stringify([...entries.values()])); } catch { /* the server copy remains */ }
    }

    // Sends only the questions whose time or visits changed since the last successful save.
    async function push() {
      store();
      if (!ready) return;
      if (saving) await saving;
      const signature = row => `${row.active_ms}:${row.visits}`;
      const batch = [...entries.values()].filter(row => sent.get(row.position) !== signature(row)).map(row => ({ ...row }));
      if (!batch.length) return;
      sentAt = Date.now();
      saving = (async () => {
        try {
          for (let offset = 0; offset < batch.length; offset += 500) {
            const part = batch.slice(offset, offset + 500);
            const { error } = await supabase.rpc('save_quiz_question_telemetry', { session_key: quizKey, entries: part });
            if (error) return;
            for (const row of part) sent.set(row.position, signature(row));
          }
        } catch { /* unsent rows go with the next save */ }
      })();
      await saving;
      saving = null;
    }

    function tick() {
      store();
      if (Date.now() - sentAt >= SERVER_INTERVAL) void push();
    }

    function visibility() {
      sync();
      if (document.visibilityState === 'hidden') void push();
    }

    function sync() {
      mark();
      running = null;
      const next = selection.current;
      if (!next.enabled || next.position !== viewedPosition) viewedPosition = null;
      if (!ready || !next.enabled || document.visibilityState !== 'visible' || !document.hasFocus()) {
        store();
        return;
      }
      if (viewedPosition !== next.position) {
        const iso = new Date().toISOString();
        const row = entries.get(next.position) || { position: next.position, active_ms: 0, visits: 0, first_viewed_at: iso };
        entries.set(next.position, { ...row, visits: row.visits + 1, last_viewed_at: iso });
        viewedPosition = next.position;
        dirty = true;
      }
      running = { position: next.position, started: performance.now() };
      store();
    }

    runtime.current = { entries, mark, store, push, sync };
    const unlocked = new Promise(resolve => { release = resolve; });
    // Keep the same lock as open tabs running the previous release to avoid counting twice.
    void navigator.locks.request(legacyName, { signal: lock.signal }, async () => {
      if (disposed) return;
      // Either release can hold the latest offline checkpoint for a given question.
      for (const key of [legacyName, name]) {
        try {
          const saved = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(saved)) mergeEntries(entries, saved);
        } catch { /* ignore an unavailable or malformed checkpoint */ }
      }
      try {
        const { data } = await supabase.rpc('load_quiz_question_telemetry', { session_key: quizKey });
        if (Array.isArray(data)) {
          mergeEntries(entries, data);
          for (const row of data) sent.set(row.position, `${row.active_ms}:${row.visits}`);
        }
      } catch { /* the local checkpoint still restores the clock */ }
      if (disposed) return;
      ready = true;
      dirty = entries.size > 0;
      sync();
      await unlocked;
    }).catch(() => {});
    const interval = window.setInterval(tick, PERSIST_INTERVAL);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('focus', sync);
    window.addEventListener('blur', sync);
    window.addEventListener('pagehide', push);
    return () => {
      void push();
      disposed = true;
      lock.abort();
      release();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('focus', sync);
      window.removeEventListener('blur', sync);
      window.removeEventListener('pagehide', push);
    };
  }, [quizKey]);

  useLayoutEffect(() => {
    selection.current = { position, enabled };
    runtime.current?.sync();
  }, [position, enabled, quizKey]);

  const checkpoint = useCallback(({ remote = false } = {}) => remote ? runtime.current?.push() : runtime.current?.store(), []);
  const withQuestionTimes = useCallback(questions => {
    const current = runtime.current;
    current?.mark();
    return questions.map((question, index) => {
      const time = current?.entries.get(index)?.active_ms;
      return time > 0 ? { ...question, timeSpent: Math.max(Number(question.timeSpent) || 0, time / 1000) } : question;
    });
  }, []);
  return { checkpoint, withQuestionTimes };
}
