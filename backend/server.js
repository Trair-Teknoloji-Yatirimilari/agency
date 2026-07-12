/* ============================================================
   MAISON NOIR — mektumu.com  |  Modeling Agency API
   Node.js + Express + PostgreSQL
   Serves JSON at /api/*  (Nginx serves the static frontend
   and proxies /api to this process).
   ============================================================ */
'use strict';

require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const PORT = process.env.PORT || 5010;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || 5432,
  user: process.env.PGUSER || 'mektumu',
  password: process.env.PGPASSWORD || '',
  database: process.env.PGDATABASE || 'mektumu',
});

const app = express();
app.use(express.json({ limit: '20mb' })); // base64 photos can be large

/* ---------------- DB init + seed ---------------- */
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mn_models(
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      division TEXT,
      height TEXT,
      img TEXT,
      sort_order INT DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS mn_applications(
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ DEFAULT now(),
      status TEXT DEFAULT 'new',
      data JSONB NOT NULL,
      photos JSONB DEFAULT '{}'::jsonb
    );
    CREATE TABLE IF NOT EXISTS mn_settings(
      id INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL
    );
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM mn_models');
  if (rows[0].c === 0) {
    const seed = defaultModels();
    for (let i = 0; i < seed.length; i++) {
      const m = seed[i];
      await pool.query(
        'INSERT INTO mn_models(name,division,height,img,sort_order) VALUES($1,$2,$3,$4,$5)',
        [m.name, m.div, m.height, m.img, i]
      );
    }
  }
  const s = await pool.query('SELECT 1 FROM mn_settings WHERE id=1');
  if (s.rowCount === 0) {
    await pool.query('INSERT INTO mn_settings(id,data) VALUES(1,$1)', [
      JSON.stringify({
        name: 'MAISON NOIR', tag: 'Model & Talent Management',
        email: 'hello@mektumu.com', phone: '+90 000 000 00 00',
        cities: 'New York, Milan, Istanbul',
      }),
    ]);
  }
  console.log('DB ready.');
}

function defaultModels() {
  const W = 'Women', M = 'Men', N = 'New Faces';
  return [
    { name: 'Ava Moreau', div: W, height: '178', img: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600&q=80&auto=format&fit=crop' },
    { name: 'Elias Roth', div: M, height: '186', img: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&q=80&auto=format&fit=crop' },
    { name: 'Noor Karim', div: W, height: '176', img: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&q=80&auto=format&fit=crop' },
    { name: 'Marco Vidal', div: N, height: '183', img: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&q=80&auto=format&fit=crop' },
    { name: 'Lena Sø', div: N, height: '177', img: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&q=80&auto=format&fit=crop' },
    { name: 'Theo Blanc', div: M, height: '188', img: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=600&q=80&auto=format&fit=crop' },
    { name: 'Iris Delacroix', div: W, height: '179', img: 'https://images.unsplash.com/photo-1488426862026-3ee7f3f5c6d0?w=600&q=80&auto=format&fit=crop' },
    { name: 'Kai Lund', div: M, height: '185', img: 'https://images.unsplash.com/photo-1504257432389-52343af06ae3?w=600&q=80&auto=format&fit=crop' },
  ];
}

/* ---------------- auth ---------------- */
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'no token' });
  try { jwt.verify(token, JWT_SECRET); next(); }
  catch (e) { return res.status(401).json({ error: 'invalid token' }); }
}

/* ---------------- routes ---------------- */
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.post('/api/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || password !== ADMIN_PASSWORD)
    return res.status(401).json({ error: 'wrong password' });
  const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

/* ---- models ---- */
app.get('/api/models', async (req, res) => {
  const { rows } = await pool.query('SELECT id,name,division AS div,height,img FROM mn_models ORDER BY sort_order,id');
  res.json(rows);
});
app.post('/api/models', auth, async (req, res) => {
  const { name, div, height, img } = req.body || {};
  const { rows } = await pool.query(
    'INSERT INTO mn_models(name,division,height,img,sort_order) VALUES($1,$2,$3,$4,(SELECT COALESCE(MAX(sort_order),0)+1 FROM mn_models)) RETURNING id,name,division AS div,height,img',
    [name || 'Untitled', div || 'Women', height || '', img || '']
  );
  res.json(rows[0]);
});
app.put('/api/models/:id', auth, async (req, res) => {
  const { name, div, height, img } = req.body || {};
  await pool.query('UPDATE mn_models SET name=$1,division=$2,height=$3,img=$4 WHERE id=$5',
    [name, div, height, img, req.params.id]);
  res.status(204).end();
});
app.delete('/api/models/:id', auth, async (req, res) => {
  await pool.query('DELETE FROM mn_models WHERE id=$1', [req.params.id]);
  res.status(204).end();
});
app.post('/api/models/reset', auth, async (req, res) => {
  await pool.query('DELETE FROM mn_models');
  const seed = defaultModels();
  for (let i = 0; i < seed.length; i++) {
    const m = seed[i];
    await pool.query('INSERT INTO mn_models(name,division,height,img,sort_order) VALUES($1,$2,$3,$4,$5)',
      [m.name, m.div, m.height, m.img, i]);
  }
  res.status(204).end();
});

/* ---- settings ---- */
app.get('/api/settings', async (req, res) => {
  const { rows } = await pool.query('SELECT data FROM mn_settings WHERE id=1');
  res.json(rows[0] ? rows[0].data : {});
});
app.put('/api/settings', auth, async (req, res) => {
  await pool.query('UPDATE mn_settings SET data=$1 WHERE id=1', [JSON.stringify(req.body || {})]);
  res.status(204).end();
});

/* ---- applications ---- */
app.post('/api/applications', async (req, res) => {
  const { data, photos } = req.body || {};
  if (!data || !data.email) return res.status(400).json({ error: 'missing data' });
  const { rows } = await pool.query(
    'INSERT INTO mn_applications(data,photos,status) VALUES($1,$2,$3) RETURNING id',
    [JSON.stringify(data), JSON.stringify(photos || {}), 'new']
  );
  // (Optional) hook: send yourself an email here via nodemailer / an SMTP relay.
  res.json({ ok: true, id: rows[0].id });
});
app.get('/api/applications', auth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, created_at, status, data, photos FROM mn_applications ORDER BY created_at DESC'
  );
  res.json(rows.map(r => ({
    id: 'app_' + r.id, ts: new Date(r.created_at).getTime(),
    status: r.status, data: r.data, photos: r.photos || {},
  })));
});
app.patch('/api/applications/:id', auth, async (req, res) => {
  const id = String(req.params.id).replace(/^app_/, '');
  await pool.query('UPDATE mn_applications SET status=$1 WHERE id=$2', [req.body.status, id]);
  res.status(204).end();
});
app.delete('/api/applications/:id', auth, async (req, res) => {
  const id = String(req.params.id).replace(/^app_/, '');
  await pool.query('DELETE FROM mn_applications WHERE id=$1', [id]);
  res.status(204).end();
});
app.delete('/api/applications', auth, async (req, res) => {
  await pool.query('DELETE FROM mn_applications');
  res.status(204).end();
});

/* ---------------- start ---------------- */
init()
  .then(() => app.listen(PORT, '127.0.0.1', () => console.log('mektumu API on 127.0.0.1:' + PORT)))
  .catch(err => { console.error('Init failed:', err); process.exit(1); });
