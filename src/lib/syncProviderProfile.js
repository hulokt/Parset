// On first OAuth sign-in, copy provider name/avatar into profiles when fields are empty.
import { supabase } from './supabaseClient';
import { getCurrentProfileCache, patchCurrentProfileCache } from './currentProfileCache';
import { notifyProfileAvatarUpdated, resolveProfileAvatarUrl } from './profileAvatarStorage';

/** Provider avatar from OAuth metadata (Google, etc.). */
export function getProviderAvatarUrl(user) {
  const meta = user?.user_metadata ?? {};
  const url = meta.avatar_url || meta.picture || null;
  return typeof url === 'string' && url.trim() ? url.trim() : null;
}

export function getProviderDisplayName(user) {
  const meta = user?.user_metadata ?? {};
  const name = meta.full_name || meta.name || meta.display_name || null;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

/** True when avatar_url is a Supabase storage path (user uploaded via app). */
export function isCustomUploadedAvatarPath(avatarUrl) {
  if (!avatarUrl || typeof avatarUrl !== 'string') return false;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return false;
  return !/^(https?:|data:|blob:)/i.test(trimmed);
}

/**
 * Fill missing profile fields from OAuth provider metadata.
 * Uses the shared profile cache when available — no extra profiles read.
 */
export async function syncProviderProfile(user, opts = {}) {
  if (!user?.id) return { updated: false };

  const providerAvatar = getProviderAvatarUrl(user);
  const providerName = getProviderDisplayName(user);

  const cached = opts.existing ?? getCurrentProfileCache(user.id);
  let row = cached
    ? {
        user_id: user.id,
        display_name: cached.display_name,
        avatar_url: cached.avatar_url,
        updated_at: cached.updated_at,
      }
    : null;

  if (!row) {
    const { data, error: readErr } = await supabase
      .from('profiles')
      .select('user_id, display_name, avatar_url, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();
    if (readErr) return { updated: false };
    row = data;
  }

  const now = new Date().toISOString();
  const patch = { user_id: user.id, updated_at: now };
  let shouldWrite = false;

  if (!row) {
    if (providerName) patch.display_name = providerName;
    if (providerAvatar) patch.avatar_url = providerAvatar;
    shouldWrite = Boolean(patch.display_name || patch.avatar_url);
  } else {
    if (!String(row.display_name ?? '').trim() && providerName) {
      patch.display_name = providerName;
      shouldWrite = true;
    }

    const currentAvatar = row.avatar_url;
    // Never overwrite a user-uploaded storage path with the provider picture.
    const hasCustomAvatar = isCustomUploadedAvatarPath(currentAvatar);
    const avatarMissing = !currentAvatar || !String(currentAvatar).trim();

    if (avatarMissing && providerAvatar) {
      patch.avatar_url = providerAvatar;
      shouldWrite = true;
    } else if (!hasCustomAvatar && providerAvatar && currentAvatar !== providerAvatar) {
      patch.avatar_url = providerAvatar;
      shouldWrite = true;
    }
  }

  if (!shouldWrite) return { updated: false };

  const { error: writeErr } = await supabase.from('profiles').upsert([patch], { onConflict: 'user_id' });
  if (writeErr) return { updated: false };

  const avatarPath = patch.avatar_url ?? row?.avatar_url ?? null;
  patchCurrentProfileCache(
    user.id,
    {
      display_name: patch.display_name ?? row?.display_name ?? cached?.display_name ?? null,
      avatar_url: avatarPath,
      bio: cached?.bio ?? null,
      settings: cached?.settings ?? null,
      updated_at: now,
    },
    user,
  );
  notifyProfileAvatarUpdated({
    userId: user.id,
    avatarPath,
    avatarPreviewUrl: avatarPath ? resolveProfileAvatarUrl(avatarPath, now) : null,
  });

  return { updated: true, avatarPath, displayName: patch.display_name ?? row?.display_name };
}

