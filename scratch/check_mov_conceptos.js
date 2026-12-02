const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const rows = db.prepare("SELECT id, concepto, notas, carrera FROM movimientos LIMIT 30").all();
console.log(rows);
