const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

db.prepare("DELETE FROM anios_lectivos WHERE anio != 2026").run();
db.prepare("DELETE FROM movimientos WHERE anio != 2026 OR strftime('%Y', fecha) = '2027'").run();
db.prepare("UPDATE anios_lectivos SET estado = 'ACTIVO', fecha_cierre = NULL, backup_archivo = NULL, notas = 'Año Lectivo y Fiscal 2026 en Operación Oficial' WHERE anio = 2026").run();
db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();

console.log('anios_lectivos actualizados:', db.prepare('SELECT * FROM anios_lectivos').all());
console.log('Total movimientos:', db.prepare('SELECT COUNT(*) as c, SUM(monto) as s FROM movimientos').get());
