// Display labels and timestamps for chat message rows.
export function profileLabel(profile, currentUserId) {
  if (!profile) return 'Unknown';
  if (currentUserId && profile.user_id === currentUserId) return 'You';
  if (profile.label) return profile.label;
  if (profile.first_name && profile.last_name) {
    return `${profile.first_name} ${profile.last_name}`;
  }
  if (profile.first_name) return profile.first_name;
  if (profile.display_name?.trim()) return profile.display_name.trim();
  if (profile.handle) return `@${profile.handle}`;
  return 'Unknown';
}

export function profileInitials(profile) {
  const label = profileLabel(profile);
  if (label === 'Unknown' || label === 'You') return label.slice(0, 1).toUpperCase();
  const parts = label.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase();
}

export function formatChatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatFullTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
