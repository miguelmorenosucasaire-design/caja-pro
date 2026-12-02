const fs = require('fs');
const xlsx = require('xlsx');

// Let's check 19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx
const wb = xlsx.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
console.log('Sheet names:', wb.SheetNames);
for (const sheetName of wb.SheetNames) {
  const ws = wb.Sheets[sheetName];
  const data = xlsx.utils.sheet_to_json(ws, { header: 1 });
  console.log(`Sheet: ${sheetName}, rows: ${data.length}`);
  data.forEach((row, idx) => {
    const rowStr = JSON.stringify(row);
    if (/debe|cuenta|saldo|pendiente|rojo|falta/i.test(rowStr)) {
      console.log(`[${sheetName}] Row ${idx + 1}:`, rowStr);
    }
  });
}
