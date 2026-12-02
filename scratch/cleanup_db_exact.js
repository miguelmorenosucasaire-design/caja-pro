const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

db.prepare("DELETE FROM movimientos WHERE id >= 813 OR anio = 2027 OR concepto LIKE '%Saldo inicial transferido%'").run();
db.prepare("DELETE FROM anios_lectivos WHERE anio != 2026").run();
db.prepare("UPDATE anios_lectivos SET estado = 'ACTIVO' WHERE anio = 2026").run();
db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();

const mov = db.prepare("SELECT COUNT(*) as count, SUM(monto) as total FROM movimientos").get();
const est = db.prepare("SELECT COUNT(*) as count FROM estudiantes").get();
console.log('Movimientos:', mov);
console.log('Estudiantes:', est);
console.log('Años lectivos:', db.prepare("SELECT * FROM anios_lectivos").all());
