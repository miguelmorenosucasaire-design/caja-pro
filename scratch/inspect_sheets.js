const XLSX = require('xlsx');
const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');

for (const name of wb.SheetNames) {
  console.log('==============================');
  console.log('SHEET:', name);
  const sheet = wb.Sheets[name];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  console.log('Rows count:', rows.length);
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    if (rows[i] && rows[i].length > 0) {
      console.log('  Row ' + i + ':', JSON.stringify(rows[i]));
    }
  }
}
