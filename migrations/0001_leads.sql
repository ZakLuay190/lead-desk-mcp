CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  area TEXT NOT NULL,
  intent TEXT NOT NULL CHECK(intent IN ('buy', 'rent')),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'contacted', 'closed')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leads_status_created ON leads(status, created_at);
