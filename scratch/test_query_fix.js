const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const yearStr = '2026';

// Old query
const oldIng = db.prepare("SELECT COALESCE(SUM(monto), 0) as total FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado' AND strftime('%Y', fecha) = ?").get(yearStr);
console.log('Old query total:', oldIng.total);

// New query
const newIng = db.prepare("SELECT COALESCE(SUM(monto), 0) as total FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))").get(yearStr, Number(yearStr));
console.log('New query total:', newIng.total);
