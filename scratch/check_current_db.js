const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
for (const t of tables) {
    if (t.name.startsWith('sqlite_')) continue;
    const c = db.prepare(`SELECT count(*) as c FROM ${t.name}`).get().c;
    console.log(`${t.name}: ${c}`);
}
