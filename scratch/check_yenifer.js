const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

console.log('--- MOVIMIENTOS 706 / YENIFER ---');
console.log(db.prepare("SELECT * FROM movimientos WHERE comprobante LIKE '%706%' OR nombre LIKE '%Yenifer%' OR nombre LIKE '%Apaza%'").all());

console.log('--- ESTUDIANTES YENIFER ---');
console.log(db.prepare("SELECT * FROM estudiantes WHERE nombre LIKE '%Yenifer%' OR nombre LIKE '%Apaza%'").all());
