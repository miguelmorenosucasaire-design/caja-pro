const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const rows = db.prepare("SELECT DISTINCT notas, concepto, carrera FROM movimientos").all();
console.log(rows);
