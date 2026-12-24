import { brand } from '../branding/brand';

/** Where a confirmation link brings someone back. The github.io address is only a mirror, so it points at the real site. */
export const authRedirectUrl = () => {
  const origin = window.location.hostname.endsWith('.github.io') ? brand.origin : window.location.origin;
  return `${origin}${(import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')}/auth/callback`;
};
