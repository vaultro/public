/**
 * E12: local address book with labels, allowlisting and poisoning detection.
 *
 * ENS/UD resolution is intentionally not baked in here; resolved names can be
 * stored as labels by the caller, keeping this module offline-testable.
 */

import { analyzeAddress } from './security/anti-phishing';
import { ADDRESS_RE } from '@vaultro/shared/validation';

export interface Contact {
  address: string;
  label: string;
  chainIds?: number[];
}

export interface AddressBookStore {
  list(): Promise<Contact[]>;
  upsert(contact: Contact): Promise<void>;
  remove(address: string): Promise<void>;
}

export class MemoryAddressBookStore implements AddressBookStore {
  private readonly contacts = new Map<string, Contact>();

  async list() {
    return [...this.contacts.values()];
  }

  async upsert(contact: Contact) {
    this.contacts.set(contact.address.toLowerCase(), contact);
  }

  async remove(address: string) {
    this.contacts.delete(address.toLowerCase());
  }
}

const LOCAL_STORAGE_KEY = 'vaultro_address_book_v1';

/** Persistent address book for the extension/app. */
export class LocalStorageAddressBookStore implements AddressBookStore {
  async list(): Promise<Contact[]> {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Contact[]) : [];
    } catch {
      return [];
    }
  }

  async upsert(contact: Contact) {
    const normalized = normalizeContact(contact);
    const current = await this.list();
    const others = current.filter((item) => item.address.toLowerCase() !== normalized.address);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify([...others, normalized]));
  }

  async remove(address: string) {
    const current = await this.list();
    const target = address.toLowerCase();
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(current.filter((item) => item.address.toLowerCase() !== target)),
    );
  }
}

export function normalizeContact(input: Contact): Contact {
  if (!ADDRESS_RE.test(input.address)) throw new Error('Invalid contact address');
  const label = input.label.trim();
  if (!label || label.length > 64) throw new Error('Invalid contact label');
  return { ...input, address: input.address.toLowerCase(), label };
}

export async function findContact(store: AddressBookStore, address: string): Promise<Contact | null> {
  const contacts = await store.list();
  return contacts.find((contact) => contact.address.toLowerCase() === address.toLowerCase()) ?? null;
}

export async function checkAddressSafety(store: AddressBookStore, address: string) {
  const contacts = await store.list();
  const known = contacts.map((contact) => contact.address);
  const assessment = analyzeAddress(address, known);
  const contact = await findContact(store, address);
  return { ...assessment, contact };
}
