const XLSX = require('xlsx');
const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

const validStudentReceipts = [];
const anulados = [];
const convenios = [];

for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num) || num < 601 || num > 852) continue;
  
  const nombreRaw = String(r[2] || '').trim();
  const progRaw = String(r[3] || '').trim();
  const modRaw = String(r[5] || '').trim();
  
  const isAnulado = nombreRaw.toUpperCase().includes('ANULADO') || progRaw.toUpperCase().includes('ANULADO') || modRaw.toUpperCase().includes('ANULADO') || ['NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(nombreRaw.toUpperCase());
  
  if (isAnulado) {
    anulados.push({ num, nombre: nombreRaw, prog: progRaw, obs: r[9] });
  } else if (progRaw.toUpperCase().includes('GENERAL') || modRaw.toUpperCase().includes('CONVENIO')) {
    convenios.push({ num, nombre: nombreRaw, prog: progRaw, monto: r[4] });
  } else {
    validStudentReceipts.push({
      num,
      fecha: r[1],
      nombre: nombreRaw,
      programa: progRaw,
      monto: parseFloat(r[4]) || 0,
      modulo: modRaw,
      turno: r[6],
      dni: String(r[7] || '').trim(),
      cel: String(r[8] || '').trim(),
      obs: r[9]
    });
  }
}

console.log('Anulados (' + anulados.length + '):', anulados);
console.log('Convenios (' + convenios.length + '):', convenios);
console.log('Valid Student Receipts count:', validStudentReceipts.length);
console.log('Total sum:', anulados.length + convenios.length + validStudentReceipts.length);
