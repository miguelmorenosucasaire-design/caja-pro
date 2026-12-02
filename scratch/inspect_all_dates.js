const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const db = new DatabaseSync('caja_institucional.db');
const movs = db.prepare('SELECT comprobante, fecha, nombre, estado FROM movimientos ORDER BY CAST(comprobante AS INTEGER) ASC').all();
const jsonArr = JSON.parse(fs.readFileSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json', 'utf8'));

console.log('=== TODAS LAS FECHAS FUERA DE SECUENCIA O N/A ===');
for (let i = 0; i < movs.length; i++) {
  const m = movs[i];
  const prev = i > 0 ? movs[i - 1] : null;
  const next = i < movs.length - 1 ? movs[i + 1] : null;
  const isNA = !m.fecha || m.fecha === 'N/A' || !/^\d{4}-\d{2}-\d{2}$/.test(m.fecha);
  const outPrev = prev && prev.fecha !== 'N/A' && m.fecha !== 'N/A' && m.fecha < prev.fecha;
  const outNext = next && next.fecha !== 'N/A' && m.fecha !== 'N/A' && m.fecha > next.fecha;
  if (isNA || outPrev || outNext) {
    console.log(`\n[Boleta ${m.comprobante}] DB=${m.fecha} | Estado=${m.estado} | Nombre=${m.nombre}`);
    for (let k = Math.max(0, i - 2); k <= Math.min(movs.length - 1, i + 2); k++) {
      const r = movs[k];
      const jr = jsonArr.find(x => x.numero_recibo === r.comprobante);
      console.log(`  ${k === i ? '>>>' : '   '} ${r.comprobante} | DB:${r.fecha} | JSON:${jr ? jr.fecha : '-'} | ${r.nombre}`);
    }
  }
}
