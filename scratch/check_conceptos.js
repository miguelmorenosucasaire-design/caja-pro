const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const rows = db.prepare('SELECT id, comprobante, nombre, carrera, concepto, notas FROM movimientos LIMIT 15').all();
console.log('Sample movimientos:', JSON.stringify(rows, null, 2));

const conceptos = db.prepare('SELECT DISTINCT concepto FROM movimientos').all();
console.log('Distinct conceptos:', conceptos);
