// Account page toggles for chat notifications and privacy.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccountToggle } from '../account/AccountToggle';
import { chatFetchSettings, chatUpdateSettings } from '../../lib/chat/chatApi';
import UsernameForm from './UsernameForm';
import { useChat } from '../../features/chat/ChatProvider';

export default function AccountChatSettings() {
  const chat = useChat();
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saveTimerRef = useRef(null);
  const pendingRef = useRef(null);
  const draftRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await chatFetchSettings();
      setDraft(data.settings ?? {});
      draftRef.current = data.settings ?? {};
    } catch (e) {
      setError(e.message || 'Could not load message settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [load]);

  const flushSave = async (patch, prevDraft) => {
    setSaving(true);
    try {
      const data = await chatUpdateSettings(patch);
      draftRef.current = data.settings ?? { ...prevDraft, ...patch };
      setDraft(draftRef.current);
    } catch (e) {
      setDraft(prevDraft);
      draftRef.current = prevDraft;
      setError(e.message || 'Could not save.');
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
    setError('');

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const toSave = pendingRef.current;
      pendingRef.current = null;
      if (toSave) flushSave(toSave, prevDraft);
    }, 600);
  };

  if (loading) {
    return <p className="text-[13px] text-[var(--muted)]">Loading message settings…</p>;
  }

  if (!draft) {
    return (
      <p className="text-[13px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
        {error || 'Message settings unavailable.'}
      </p>
    );
  }

  const rows = [
    {
      section: 'Privacy',
      items: [
        {
          key: 'allow_name_search',
          label: 'Let people add me by username',
          desc: 'They need your exact username. Nobody can browse or search for accounts.',
        },
        {
          key: 'allow_email_search',
          label: 'Let people add me by email',
          desc: 'They need your full email address, and never see it anywhere in Parset.',
        },
        {
          key: 'allow_direct_requests',
          label: 'Take new requests',
          desc: 'Turn this off to stop all new requests. The sender is not told.',
        },
      ],
    },
    {
      section: 'Notifications & presence',
      items: [
        {
          key: 'mute_notifications',
          label: 'Mute chat notifications',
          desc: 'Turn off alerts for new messages while you study.',
        },
        {
          key: 'show_online_status',
          label: 'Show online status in conversations',
          desc: 'Let people you are chatting with see when you are active.',
        },
      ],
    },
  ];

  return (
    <div className="max-w-lg">
      {saving && (
        <p className="mb-3 text-[12px] text-[var(--muted)]">Saving…</p>
      )}
      {error && (
        <p className="mb-3 text-[13px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
          {error}
        </p>
      )}
      <section className="mb-6"><UsernameForm /></section>
      {rows.map(({ section, items }) => (
        <div key={section} className="mb-6">
          <h3 className="mb-2 font-[family-name:var(--font-display)] text-[16px] font-light text-[var(--ink)]">
            {section}
          </h3>
          <div className="tl-account-card">
            {items.map(({ key, label, desc }) => (
              <div key={key} className="tl-settings-row" style={{ padding: '14px 16px' }}>
                <div className="min-w-0 flex-1">
                  <p className="tl-settings-row__label">{label}</p>
                  <p className="tl-settings-row__hint">{desc}</p>
                </div>
                <AccountToggle
                  checked={Boolean(draft[key])}
                  onChange={(v) => scheduleSave({ [key]: v })}
                  label={label}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-[13px] text-[var(--muted)]">
        See and unblock people in{' '}
        <button
          type="button"
          className="text-[var(--ink)] underline underline-offset-2 hover:no-underline"
          onClick={() => chat.openPeopleSection?.('blocked')}
        >
          Blocked people
        </button>
        .
      </p>
    </div>
  );
}
