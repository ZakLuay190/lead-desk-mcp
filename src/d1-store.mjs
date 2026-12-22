const fields = 'id, event_id AS eventId, name, email, area, intent, status, created_at AS createdAt';
export class D1Store {
  constructor(db) { this.db = db; }
  async create(input) {
    const id = crypto.randomUUID();
    const r = await this.db.prepare('INSERT INTO leads (id,event_id,name,email,area,intent,created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING')
      .bind(id, input.eventId, input.name, input.email, input.area, input.intent, new Date().toISOString()).run();
    const lead = await this.db.prepare(`SELECT ${fields} FROM leads WHERE event_id=?`).bind(input.eventId).first();
    return { lead, duplicate: r.meta.changes === 0 };
  }
  async list(status) {
    const q = status ? this.db.prepare(`SELECT ${fields} FROM leads WHERE status=? ORDER BY created_at DESC LIMIT 100`).bind(status)
      : this.db.prepare(`SELECT ${fields} FROM leads ORDER BY created_at DESC LIMIT 100`);
    return (await q.all()).results;
  }
  async get(id) { return this.db.prepare(`SELECT ${fields} FROM leads WHERE id=?`).bind(id).first(); }
  async setStatus(id, status) { await this.db.prepare('UPDATE leads SET status=? WHERE id=?').bind(status,id).run(); return this.get(id); }
  async summary() {
    const rows = (await this.db.prepare('SELECT status,COUNT(*) AS count FROM leads GROUP BY status').all()).results;
    return { new: 0, contacted: 0, closed: 0, ...Object.fromEntries(rows.map(r => [r.status,r.count])) };
  }
}
