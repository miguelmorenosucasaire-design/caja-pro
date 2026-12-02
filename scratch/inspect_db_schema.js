const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
const tables = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table'").all();
tables.forEach(t => console.log('TABLE:', t.name));
