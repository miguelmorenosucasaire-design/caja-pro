const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('demo/caja_demo.db');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables in demo/caja_demo.db:', tables.map(t => t.name));

const anios = db.prepare("SELECT * FROM anios_lectivos").all();
console.log('Anios in demo/caja_demo.db:', anios);
