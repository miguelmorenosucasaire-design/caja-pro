const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db', { readOnly: true });
const rows = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table'").all();
for (const r of rows) {
  console.log('=== TABLE:', r.name, '===');
  console.log(r.sql);
}
