const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const yearStr = '2026';
const numYear = Number(yearStr);

const ingRow = db.prepare(`
    SELECT COALESCE(SUM(monto), 0) as total 
    FROM movimientos 
    WHERE tipo = 'Ingreso' AND estado = 'Pagado' 
      AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
`).get(yearStr, numYear);
console.log('Total ingresos:', ingRow.total);

let sumChart = 0;
for (let m = 1; m <= 12; m++) {
    const mStr = String(m).padStart(2, '0');
    const rowM = db.prepare(`
        SELECT 
            COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as ing,
            COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as egr,
            COUNT(CASE WHEN estado = 'Pagado' THEN 1 END) as total_movs
        FROM movimientos 
        WHERE (strftime('%Y', fecha) = ? AND strftime('%m', fecha) = ?)
           OR (? = '10' AND anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = ''))
    `).get(yearStr, mStr, mStr, numYear);
    sumChart += rowM.ing;
    if (rowM.ing > 0) {
        console.log(`Mes ${mStr}: S/. ${rowM.ing}`);
    }
}
console.log('Suma de los 12 meses del gráfico:', sumChart);

const metodosRows = db.prepare(`
    SELECT COALESCE(metodo_pago, 'Efectivo') as metodo,
           COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_ingreso,
           COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_egreso,
           COUNT(CASE WHEN estado = 'Pagado' THEN 1 END) as count
    FROM movimientos 
    WHERE (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
    GROUP BY metodo_pago
`).all(yearStr, numYear);
console.log('Métodos:', metodosRows);
let sumMetodos = 0;
metodosRows.forEach(r => sumMetodos += r.total_ingreso);
console.log('Suma métodos:', sumMetodos);
