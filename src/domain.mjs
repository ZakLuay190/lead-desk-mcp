export const STATUSES = ['new', 'contacted', 'closed'];
export function validateLead(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object');
  const allowed = ['eventId', 'name', 'email', 'area', 'intent'];
  if (Object.keys(value).some(k => !allowed.includes(k))) throw new Error('Unknown field');
  const result = {};
  for (const [key, max] of [['eventId', 100], ['name', 100], ['email', 254], ['area', 120]]) {
    if (typeof value[key] !== 'string' || !value[key].trim() || value[key].length > max || /[\u0000-\u001f]/.test(value[key])) throw new Error(`Invalid ${key}`);
    result[key] = value[key].trim();
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) throw new Error('Invalid email');
  result.email = result.email.toLowerCase();
  if (!['buy', 'rent'].includes(value.intent)) throw new Error('Invalid intent');
  result.intent = value.intent;
  return result;
}

// A transparent template, not an LLM-generated message. Never sends anything.
export function draftFollowup(lead) {
  return `Hello ${lead.name}, thank you for your enquiry about ${lead.intent === 'buy' ? 'buying' : 'renting'} in ${lead.area}. Would you like to share your preferred property type and a convenient time to speak? This is a draft for human review.`;
}

export class MemoryStore {
  constructor() { this.rows = []; }
  async create(input) {
    const existing = this.rows.find(r => r.eventId === input.eventId);
    if (existing) return { lead: existing, duplicate: true };
    const lead = { ...input, id: crypto.randomUUID(), status: 'new', createdAt: new Date().toISOString() };
    this.rows.push(lead); return { lead, duplicate: false };
  }
  async list(status) { return this.rows.filter(r => !status || r.status === status).slice(-100).reverse(); }
  async get(id) { return this.rows.find(r => r.id === id) || null; }
  async setStatus(id, status) { const row = await this.get(id); if (row) row.status = status; return row; }
  async summary() {
    return Object.fromEntries(STATUSES.map(s => [s, this.rows.filter(r => r.status === s).length]));
  }
}
