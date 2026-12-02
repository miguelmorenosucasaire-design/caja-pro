const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const delMov = db.prepare("DELETE FROM movimientos WHERE id = 825 OR nombre LIKE '%TEST%'").run();
console.log('Movimientos deleted:', delMov);

const delEst = db.prepare("DELETE FROM estudiantes WHERE id = 671 OR nombre LIKE '%TEST%'").run();
console.log('Estudiantes deleted:', delEst);

const cMov = db.prepare("SELECT COUNT(*) as c, SUM(monto) as s FROM movimientos").get();
console.log('Current movimientos:', cMov);

const cEst = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get();
console.log('Current estudiantes:', cEst);
