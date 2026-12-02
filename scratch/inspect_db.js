const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const movCount = db.prepare("SELECT COUNT(*) as count FROM movimientos").get();
console.log('Movimientos count:', movCount);

const lastMovs = db.prepare("SELECT * FROM movimientos ORDER BY id DESC LIMIT 10").all();
console.log('Last 10 movimientos:', JSON.stringify(lastMovs, null, 2));

const firstMovs = db.prepare("SELECT * FROM movimientos ORDER BY id ASC LIMIT 5").all();
console.log('First 5 movimientos:', JSON.stringify(firstMovs, null, 2));

const estCount = db.prepare("SELECT COUNT(*) as count FROM estudiantes").get();
console.log('Estudiantes count:', estCount);

const carreras = db.prepare("SELECT * FROM carreras").all();
console.log('Carreras:', JSON.stringify(carreras, null, 2));
