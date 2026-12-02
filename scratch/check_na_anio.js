const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const row = db.prepare('SELECT anio, count(*) as c, sum(monto) as s FROM movimientos GROUP BY anio').all();
console.log('Movimientos by anio:', row);

const naRows = db.prepare("SELECT id, comprobante, fecha, nombre, monto, anio FROM movimientos WHERE fecha = 'N/A'").all();
console.log('Movimientos with fecha N/A:', naRows);
