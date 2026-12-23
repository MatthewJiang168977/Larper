// The places around the 30 spots, from a database, with the API's own eval snapshot:
//   DATABASE_URL=... node docs/eval/quest-quality/snapshot.cjs pilot/quest-quality-places.json
const { writeFileSync } = require('node:fs');
const { api, apiRequire, ev, SPOTS } = require('./lib.cjs');
const { Pool } = apiRequire('pg');
ev.POINTS.splice(0, ev.POINTS.length, ...SPOTS); // snapshot() reads its points from here
(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const c = await pool.connect();
  await c.query('BEGIN TRANSACTION READ ONLY');
  const places = await api('ops/eval-snapshot.js').snapshot(c);
  await c.query('ROLLBACK');
  writeFileSync(process.argv[2], JSON.stringify(places));
  console.log(`${places.length} places`);
  c.release();
  await pool.end();
})();
