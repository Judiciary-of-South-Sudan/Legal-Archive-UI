import { describe, expect, it } from 'vitest';
import { readSiteContacts } from './site';

describe('readSiteContacts', () => {
  it('leaves every contact out when nothing is set', () => {
    expect(readSiteContacts({})).toEqual({ email: undefined, phone: undefined, address: undefined });
    expect(readSiteContacts({ VITE_CONTACT_EMAIL: '  ', VITE_CONTACT_ADDRESS: ' | ' }))
      .toEqual({ email: undefined, phone: undefined, address: undefined });
  });

  it('reads trimmed values and splits the address on |', () => {
    expect(readSiteContacts({
      VITE_CONTACT_EMAIL: ' archive@example.org ',
      VITE_CONTACT_PHONE: '+211 900 000 000',
      VITE_CONTACT_ADDRESS: 'Judiciary of South Sudan | Juba',
    })).toEqual({ email: 'archive@example.org', phone: '+211 900 000 000', address: ['Judiciary of South Sudan', 'Juba'] });
  });
});
