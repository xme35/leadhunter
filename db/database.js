const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'leads.db');

let db = null;
let sqlReady = null;

async function getDb() {
  if (db) return db;

  if (!sqlReady) {
    sqlReady = initSqlJs();
  }

  const SQL = await sqlReady;

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  initTables();
  return db;
}

function saveToFile() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT,
      rating REAL,
      review_count INTEGER DEFAULT 0,
      address TEXT,
      phone TEXT,
      city TEXT,
      country TEXT,
      language TEXT DEFAULT 'en',
      has_website INTEGER DEFAULT 0,
      email_status TEXT DEFAULT 'pending',
      email_to TEXT,
      email_subject TEXT,
      email_body TEXT,
      gmail_draft_id TEXT,
      search_query TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS auth_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      access_token TEXT,
      refresh_token TEXT,
      expiry_date INTEGER,
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  saveToFile();
}

async function insertLeads(leads) {
  const d = await getDb();
  const inserted = [];

  for (const lead of leads) {
    d.run(
      `INSERT INTO leads (name, category, rating, review_count, address, phone, city, country, language, has_website, search_query)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lead.name,
        lead.category || null,
        lead.rating || null,
        lead.reviewCount || 0,
        lead.address || null,
        lead.phone || null,
        lead.city || null,
        lead.country || null,
        lead.language || 'en',
        lead.hasWebsite ? 1 : 0,
        lead.searchQuery || null
      ]
    );

    const result = d.exec('SELECT last_insert_rowid() as id');
    const id = result[0].values[0][0];
    inserted.push({ ...lead, id });
  }

  saveToFile();
  return inserted;
}

async function getLeads(filters = {}) {
  const d = await getDb();
  let query = 'SELECT * FROM leads WHERE 1=1';
  const params = [];

  if (filters.status) {
    query += ' AND email_status = ?';
    params.push(filters.status);
  }
  if (filters.city) {
    query += ' AND city = ?';
    params.push(filters.city);
  }
  if (filters.category) {
    query += ' AND category = ?';
    params.push(filters.category);
  }
  if (filters.minRating) {
    query += ' AND rating >= ?';
    params.push(filters.minRating);
  }

  query += ' ORDER BY created_at DESC';

  if (filters.limit) {
    query += ' LIMIT ?';
    params.push(filters.limit);
  }

  const result = d.exec(query, params);
  if (!result.length) return [];

  const columns = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => {
      obj[col] = row[i];
    });
    return obj;
  });
}

async function getLeadById(id) {
  const d = await getDb();
  const result = d.exec('SELECT * FROM leads WHERE id = ?', [id]);
  if (!result.length || !result[0].values.length) return null;

  const columns = result[0].columns;
  const row = result[0].values[0];
  const obj = {};
  columns.forEach((col, i) => {
    obj[col] = row[i];
  });
  return obj;
}

async function updateLead(id, data) {
  const d = await getDb();
  const fields = Object.keys(data);
  const setClause = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => data[f]);
  values.push(id);

  d.run(`UPDATE leads SET ${setClause} WHERE id = ?`, values);
  saveToFile();
  return { changes: d.getRowsModified() };
}

async function deleteLead(id) {
  const d = await getDb();
  d.run('DELETE FROM leads WHERE id = ?', [id]);
  saveToFile();
  return { changes: d.getRowsModified() };
}

async function deleteAllLeads() {
  const d = await getDb();
  d.run('DELETE FROM leads');
  saveToFile();
  return { changes: d.getRowsModified() };
}

// Auth token management
async function getAuthTokens() {
  const d = await getDb();
  const result = d.exec('SELECT * FROM auth_tokens WHERE id = 1');
  if (!result.length || !result[0].values.length) return null;

  const columns = result[0].columns;
  const row = result[0].values[0];
  const obj = {};
  columns.forEach((col, i) => {
    obj[col] = row[i];
  });
  return obj;
}

async function saveAuthTokens(tokens) {
  const d = await getDb();
  d.run(
    `INSERT INTO auth_tokens (id, access_token, refresh_token, expiry_date, updated_at)
     VALUES (1, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       access_token = ?,
       refresh_token = COALESCE(?, auth_tokens.refresh_token),
       expiry_date = ?,
       updated_at = datetime('now')`,
    [
      tokens.access_token || null,
      tokens.refresh_token || null,
      tokens.expiry_date || null,
      tokens.access_token || null,
      tokens.refresh_token || null,
      tokens.expiry_date || null
    ]
  );
  saveToFile();
}

module.exports = {
  getDb,
  insertLeads,
  getLeads,
  getLeadById,
  updateLead,
  deleteLead,
  deleteAllLeads,
  getAuthTokens,
  saveAuthTokens
};
