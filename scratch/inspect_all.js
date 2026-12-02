const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
const XLSX = require('xlsx');

console.log('Total estudiantes in DB:', db.prepare('SELECT COUNT(*) as c FROM estudiantes').get().c);
console.log('Total movimientos in DB:', db.prepare('SELECT COUNT(*) as c FROM movimientos').get().c);
console.log('Total movimientos anulados:', db.prepare("SELECT COUNT(*) as c FROM movimientos WHERE estado = 'Anulado' OR LOWER(concepto) LIKE '%anulado%'").get().c);

const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

console.log('Excel total rows in sheet:', rows.length);
let validReceipts = 0;
let anuladosInExcel = 0;
for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num)) continue;
  validReceipts++;
  const nom = String(r[2] || '');
  if (nom.toUpperCase().includes('ANULADO') || String(r[3] || '').toUpperCase().includes('ANULADO')) {
    anuladosInExcel++;
    console.log('Anulado in Excel row ' + i + ': Recibo ' + num + ' -> ' + nom);
  }
}
console.log('Valid receipts in Excel:', validReceipts, 'Anulados in Excel:', anuladosInExcel);
