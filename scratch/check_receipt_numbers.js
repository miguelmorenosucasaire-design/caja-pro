const XLSX = require('xlsx');
const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num)) continue;
  if (num > 852 || num < 601) {
    console.log('Row ' + i + ': Recibo ' + num + ' ->', r);
  }
}
