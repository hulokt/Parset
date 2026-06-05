import React, { useEffect, useRef, useState } from 'react';

function Toggle({ label, checked, onChange, description }) {
  return (
    <label className="flex items-start gap-3 py-2 border-b border-[var(--chat-border-soft)] cursor-pointer">
      <input
        type="checkbox"
        className="mt-1"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="text-sm font-medium block">{label}</span>
        {description && (
          <span className="text-xs text-[var(--chat-muted)]">{description}</span>
        )}
      </span>
    </label>
  );
}

export default function ChatSettings({
  userEmail,
  settings,
  onSaveSettings,
  onGoToBlocked,
  onToast,
}) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const saveTimerRef = useRef(null);
  const pendingRef = useRef(null);
  const draftRef = useRef(settings);

  useEffect(() => {
    setDraft(settings);
    draftRef.current = settings;
  }, [settings]);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  const flushSave = async (patch, prevDraft) => {
    setSaving(true);
    try {
      const data = await onSaveSettings(patch);
      draftRef.current = data.settings ?? { ...prevDraft, ...patch };
      setDraft(draftRef.current);
      onToast?.({ type: 'success', text: 'Settings saved.' });
    } catch (e) {
      setDraft(prevDraft);
      draftRef.current = prevDraft;
      onToast?.({ type: 'error', text: e.message });
    } finally {
      setSaving(false);
      pendingRef.current = null;
    }
  };

  const scheduleSave = (patch) => {
    const prevDraft = { ...draftRef.current };
    const next = { ...prevDraft, ...patch };
    setDraft(next);
    draftRef.current = next;
    pendingRef.current = { ...pendingRef.current, ...patch };

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const toSave = pendingRef.current;
      pendingRef.current = null;
      if (toSave) flushSave(toSave, prevDraft);
    }, 600);
  };

  const handleToggle = (key, value) => {
    scheduleSave({ [key]: value });
  };

  if (!draft) {
    return <p className="chat-empty text-sm">Loading settings…</p>;
  }

  return (
    <div className="chat-scroll p-3">
      <p className="text-xs text-[var(--chat-muted)] mb-3">
        Signed in as <strong>{userEmail || '—'}</strong>
        {saving && <span className="ml-2">Saving…</span>}
      </p>

      <p className="chat-section-title">Privacy</p>
      <Toggle
        label="Allow people to find me by name"
        checked={!!draft.allow_name_search}
        onChange={(v) => handleToggle('allow_name_search', v)}
      />
      <Toggle
        label="Allow people to find me by email"
        checked={!!draft.allow_email_search}
        onChange={(v) => handleToggle('allow_email_search', v)}
      />
      <Toggle
        label="Allow direct chat requests"
        checked={!!draft.allow_direct_requests}
        onChange={(v) => handleToggle('allow_direct_requests', v)}
      />

      <p className="chat-section-title">Notifications & presence</p>
      <Toggle
        label="Mute chat notifications"
        checked={!!draft.mute_notifications}
        onChange={(v) => handleToggle('mute_notifications', v)}
      />
      <Toggle
        label="Show online status in open conversations"
        checked={!!draft.show_online_status}
        onChange={(v) => handleToggle('show_online_status', v)}
      />

      {onGoToBlocked && (
        <p className="text-xs text-[var(--chat-muted)] mt-4 px-1">
          Blocked users are managed in{' '}
          <button type="button" className="chat-link-btn" onClick={onGoToBlocked}>
            People → Blocked
          </button>
        </p>
      )}
    </div>
  );
}
