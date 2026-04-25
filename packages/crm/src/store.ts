export interface Contact {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

let nextId = 1;
const contacts = new Map<string, Contact>();

export function listContacts(): Contact[] {
  return [...contacts.values()];
}

export function addContact(name: string, email: string): Contact {
  const id = String(nextId++);
  const contact: Contact = { id, name, email, createdAt: new Date().toISOString() };
  contacts.set(id, contact);
  return contact;
}
