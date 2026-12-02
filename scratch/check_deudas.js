const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

console.log('deudas_estudiantes with Yenifer or 706:');
console.log(db.prepare("SELECT * FROM deudas_estudiantes WHERE LOWER(nombre) LIKE '%yenifer%' OR notas LIKE '%706%'").all());

console.log('All deudas_estudiantes count:', db.prepare("SELECT COUNT(*) as c FROM deudas_estudiantes").get().c);
