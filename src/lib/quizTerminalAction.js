const TERMINAL_ACTION_MAX_AGE_MS = 2 * 60 * 1000;

let lastTerminalAction = null;

export const quizTerminalActionStorageKey = (quizId) =>
  quizId != null && quizId !== '' ? `satlog:quiz:${quizId}:terminalAction` : null;

const normalizeAction = (value) => {
  if (value === 'save-exit' || value === 'saving') return 'save-exit';
  if (value === 'finish' || value === 'finishing') return 'finish';
  return null;
};

const matchesTerminalAction = (stored, expected = {}) => {
  if (!stored) return false;
  const storedAction = normalizeAction(stored.action ?? stored.type);
  const expectedAction = normalizeAction(expected.action);
  const storedQuizId = stored.quizId != null ? String(stored.quizId) : null;
  const expectedQuizId = expected.quizId != null ? String(expected.quizId) : null;

  if (expectedQuizId && storedQuizId && storedQuizId !== expectedQuizId) return false;
  if (expectedAction && storedAction && storedAction !== expectedAction) return false;
  if (expected.token && stored.token && stored.token !== expected.token) return false;
  return true;
};

export function setQuizTerminalAction({ quizId, action }) {
  const normalizedAction = normalizeAction(action);
  if (!quizId || !normalizedAction) return null;

  const payload = {
    quizId: String(quizId),
    action: normalizedAction,
    status: 'pending',
    createdAt: Date.now(),
    token: `${normalizedAction}-${quizId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  };

  lastTerminalAction = payload;
  try {
    const storageKey = quizTerminalActionStorageKey(quizId);
    if (storageKey) sessionStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Sticky terminal state is a UI fallback; storage failures are non-fatal.
  }

  if (import.meta.env.DEV) {
    console.log('[Terminal Set]', {
      action: payload.action,
      quizId: payload.quizId,
      token: payload.token,
    });
  }

  return payload;
}

export function readQuizTerminalAction(currentQuizId) {
  const readStoredPayload = () => {
    try {
      const storageKey = quizTerminalActionStorageKey(currentQuizId);
      const raw = storageKey ? sessionStorage.getItem(storageKey) : null;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const payload = lastTerminalAction && matchesTerminalAction(lastTerminalAction, { quizId: currentQuizId })
    ? lastTerminalAction
    : readStoredPayload();

  const action = normalizeAction(payload?.action ?? payload?.type);
  const status = payload?.status ?? 'pending';
  const createdAt = Number(payload?.createdAt ?? payload?.at ?? 0);

  if (!payload || !action || status !== 'pending') return null;
  if (createdAt && Date.now() - createdAt > TERMINAL_ACTION_MAX_AGE_MS) return null;
  if (payload.quizId != null && String(payload.quizId) !== String(currentQuizId || '')) return null;

  return {
    quizId: payload.quizId != null ? String(payload.quizId) : null,
    action,
    status,
    createdAt,
    token: payload.token ?? null,
  };
}

export function clearQuizTerminalAction({ quizId, action, token, page = 'unknown' } = {}) {
  let cleared = false;
  const expected = { quizId, action, token };

  if (lastTerminalAction && matchesTerminalAction(lastTerminalAction, expected)) {
    lastTerminalAction = null;
    cleared = true;
  }

  try {
    const storageKey = quizTerminalActionStorageKey(quizId);
    if (storageKey) {
      const raw = sessionStorage.getItem(storageKey);
      const stored = raw ? JSON.parse(raw) : null;
      if (!stored || matchesTerminalAction(stored, expected)) {
        sessionStorage.removeItem(storageKey);
        cleared = true;
      } else if (import.meta.env.DEV) {
        console.log('[Terminal Clear Blocked]', {
          reason: 'stored action did not match clear request',
          page,
          action,
          quizId,
          token,
        });
      }
    }
    sessionStorage.removeItem('satlog:quizTerminalAction');
    sessionStorage.removeItem('satlog:resumeQuizId');
  } catch {
    // Ignore storage failures; sticky actions are a UI fallback only.
  }

  if (import.meta.env.DEV && cleared) {
    console.log('[Terminal Destination Clear]', {
      page,
      action,
      quizId,
      token,
    });
  }

  return cleared;
}
