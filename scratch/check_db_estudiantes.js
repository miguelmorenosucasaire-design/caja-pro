const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const rows = db.prepare("SELECT * FROM estudiantes LIMIT 10").all();
console.log('Sample estudiantes in DB:');
console.log(rows);

const anuladosInEst = db.prepare("SELECT * FROM estudiantes WHERE LOWER(nombre) LIKE '%anulado%' OR LOWER(carrera) LIKE '%anulado%' OR LOWER(notas) LIKE '%706%' OR codigo LIKE '%706%'").all();
console.log('Anulados in estudiantes:');
console.log(anuladosInEst);
