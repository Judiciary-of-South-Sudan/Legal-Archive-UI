/** The site's one name (tracker #14). Arabic text comes from the i18n files. */
export const SITE_NAME = 'South Sudan Legal Archive';

export interface SiteContacts {
  email?: string;
  phone?: string;
  /** Lines of the postal address. */
  address?: string[];
}

/**
 * Official contact details, set per deployment (Vercel env vars). Until the Judiciary
 * confirms them they stay unset, and the footer and Contact page show none rather than
 * placeholders.
 */
export function readSiteContacts(env: Record<string, string | undefined>): SiteContacts {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  const address = clean(env.VITE_CONTACT_ADDRESS)?.split('|').map(s => s.trim()).filter(Boolean);
  return {
    email: clean(env.VITE_CONTACT_EMAIL),
    phone: clean(env.VITE_CONTACT_PHONE),
    address: address && address.length ? address : undefined,
  };
}

export const siteContacts: SiteContacts = readSiteContacts(import.meta.env);
