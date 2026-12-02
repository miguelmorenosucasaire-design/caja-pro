const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
const XLSX = require('xlsx');

const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

const excelRows = [];
for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num) || num < 601 || num > 852) continue;
  excelRows.push({
    num,
    fecha: r[1],
    nombre: String(r[2] || '').trim(),
    programa: String(r[3] || '').trim(),
    monto: parseFloat(r[4]) || 0,
    modulo: String(r[5] || '').trim(),
    turno: String(r[6] || '').trim(),
    dni: String(r[7] || '').trim(),
    cel: String(r[8] || '').trim(),
    obs: String(r[9] || '').trim()
  });
}

const movs = db.prepare("SELECT * FROM movimientos ORDER BY comprobante ASC").all();
console.log('Excel rows:', excelRows.length, 'DB movimientos:', movs.length);

let diffs = 0;
for (let i = 0; i < excelRows.length; i++) {
  const er = excelRows[i];
  const dm = movs.find(m => parseInt(m.comprobante, 10) === er.num);
  if (!dm) {
    console.log('Missing in DB: Recibo ' + er.num);
    diffs++;
    continue;
  }
  // Check fields
  const nombreMatch = dm.nombre.toLowerCase().trim() === er.nombre.toLowerCase().trim();
  const montoMatch = Math.abs(dm.monto - er.monto) < 0.01;
  const dniMatch = (dm.dni || '').trim() === (er.dni || '').trim();
  if (!nombreMatch || !montoMatch || !dniMatch) {
    if (diffs < 15) {
      console.log(`Diff in Recibo ${er.num}:`);
      console.log(`  Excel: nombre="${er.nombre}", monto=${er.monto}, dni="${er.dni}", programa="${er.programa}", turno="${er.turno}"`);
      console.log(`  DB:    nombre="${dm.nombre}", monto=${dm.monto}, dni="${dm.dni}", carrera="${dm.carrera}", grupo="${dm.grupo}", turno="${dm.turno}"`);
    }
    diffs++;
  }
}
console.log('Total differences found between Excel and DB movimientos:', diffs);
