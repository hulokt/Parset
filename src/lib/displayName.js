// The name an account signed up with, as shown to its own student.
export function displayNameOf(user, profile) {
  const metadata = user?.user_metadata || {};
  const provided = [metadata.first_name || metadata.given_name, metadata.last_name || metadata.family_name].filter(Boolean).join(' ');
  return [profile?.display_name, metadata.name, metadata.full_name, metadata.display_name, provided, metadata.preferred_username, metadata.nickname]
    .find(value => typeof value === 'string' && value.trim() && !/^(new\s+)?user$/i.test(value.trim()))?.trim() || 'My account';
}

/** What to call someone in a greeting, or null when we do not have a real name. */
export function firstNameOf(user, profile) {
  const given = user?.user_metadata?.first_name || user?.user_metadata?.given_name;
  const name = (typeof given === 'string' && given.trim()) || displayNameOf(user, profile).split(/\s+/)[0];
  return name && name !== 'My' && !name.includes('@') && name.length <= 24 ? name : null;
}
