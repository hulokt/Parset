import React, { useEffect, useState } from 'react';
import { profileInitials } from '../../lib/chat/chatProfile';
import { resolveGroupAvatarUrl, resolveProfileAvatarUrl } from '../../lib/profileAvatarStorage';

export function resolveChatAvatarUrl(profile, { isGroup = false } = {}) {
  if (!profile) return null;
  const raw = profile.avatar_url;
  if (!raw) return null;
  if (/^(https?:|data:|blob:)/i.test(String(raw))) return String(raw);
  return isGroup ? resolveGroupAvatarUrl(raw) : resolveProfileAvatarUrl(raw);
}

// The same person keeps the same color everywhere in Messages.
export function toneOf(profile) {
  const seed = String(profile?.user_id || profile?.label || profile?.display_name || '');
  return [...seed].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % 6;
}

function isExternalAvatarUrl(src) {
  return typeof src === 'string' && /^https?:\/\//i.test(src);
}

export default function ChatAvatar({ profile, size = 40, online, isGroup = false }) {
  const px = typeof size === 'number' ? size : 40;
  const src = resolveChatAvatarUrl(profile, { isGroup });
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src, profile?.avatar_url]);
  const showImage = Boolean(src) && !broken;

  return (
    <div className="chat-avatar-wrap">
      <div
        className={`chat-avatar ${online ? 'online' : ''}${showImage ? '' : ' chat-avatar--initials'}`}
        data-tone={toneOf(profile)}
        style={{ width: px, height: px, fontSize: Math.max(11, Math.round(px * .33)) }}
      >
        {showImage ? (
          <img
            src={src}
            alt=""
            draggable={false}
            referrerPolicy={isExternalAvatarUrl(src) ? 'no-referrer' : undefined}
            onError={() => setBroken(true)}
          />
        ) : (
          profileInitials(profile)
        )}
      </div>
    </div>
  );
}
