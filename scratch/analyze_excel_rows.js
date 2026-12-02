const XLSX = require('xlsx');
const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

console.log('Headers:', rows[3]);

const items = [];
for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num) || num < 601 || num > 852) continue;
  items.push({
    rowIdx: i,
    recibo: num,
    fecha: r[1],
    nombre: r[2],
    programa: r[3],
    monto: r[4],
    modulo: r[5],
    turno: r[6],
    dni: r[7],
    cel: r[8],
    obs: r[9]
  });
}

console.log('Total valid items in Excel:', items.length);

// Count how many distinct names
const nameCounts = {};
items.forEach(it => {
  const n = String(it.nombre || '').trim();
  nameCounts[n] = (nameCounts[n] || 0) + 1;
});
console.log('Distinct names:', Object.keys(nameCounts).length);
const repeated = Object.entries(nameCounts).filter(([n, c]) => c > 1);
console.log('Repeated names count:', repeated.length);
console.log('Sample repeated names:', repeated.slice(0, 10));
