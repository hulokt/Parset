import React from 'react';
import { profileInitials } from '../../lib/chat/chatProfile';
import { resolveGroupAvatarUrl, resolveProfileAvatarUrl } from '../../lib/profileAvatarStorage';

export function resolveChatAvatarUrl(profile, { isGroup = false } = {}) {
  if (!profile) return null;
  const raw = profile.avatar_url;
  if (!raw) return null;
  return isGroup ? resolveGroupAvatarUrl(raw) : resolveProfileAvatarUrl(raw);
}

export default function ChatAvatar({ profile, size = 40, online, isGroup = false }) {
  const px = typeof size === 'number' ? size : 40;
  const src = resolveChatAvatarUrl(profile, { isGroup });
  return (
    <div className="chat-avatar-wrap">
      <div
        className={`chat-avatar ${online ? 'online' : ''}${src ? '' : ' chat-avatar--initials'}`}
        style={{ width: px, height: px, fontSize: px < 36 ? 11 : 13 }}
      >
        {src ? (
          <img src={src} alt="" draggable={false} />
        ) : (
          profileInitials(profile)
        )}
      </div>
    </div>
  );
}
