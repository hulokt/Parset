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
        style={{ width: px, height: px, fontSize: px < 36 ? 11 : 13 }}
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
