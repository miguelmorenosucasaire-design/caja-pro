const XLSX = require('xlsx');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');

// Correcciones de fechas invertidas MM/DD -> DD/MM en Mayo 2026 provenientes de formato regional US en el Excel original
const FECHAS_MAY_SWAP = {
  710: '2026-05-11',
  711: '2026-05-04',
  713: '2026-05-06',
  714: '2026-05-06',
  715: '2026-05-06',
  716: '2026-05-08',
  717: '2026-05-12',
  718: '2026-05-12',
  719: '2026-05-12',
  720: '2026-05-12',
  721: '2026-05-12',
  722: '2026-05-12',
  723: '2026-05-12',
  724: '2026-05-12'
};

function interpolateDate(prevF, nextF) {
  if (prevF && nextF) {
    const t1 = new Date(prevF + 'T12:00:00Z').getTime();
    const t2 = new Date(nextF + 'T12:00:00Z').getTime();
    const mid = new Date(Math.round((t1 + t2) / 2));
    return mid.toISOString().slice(0, 10);
  }
  return prevF || nextF || '2026-01-01';
}

function fixDatesInDb(dbPath) {
  const db = new DatabaseSync(dbPath);
  const movs = db.prepare('SELECT id, comprobante, fecha FROM movimientos ORDER BY CAST(comprobante AS INTEGER) ASC').all();

  // 1. Aplicar correcciones de Mayo 2026 (DD/MM)
  for (const m of movs) {
    const nro = parseInt(String(m.comprobante).replace(/\D/g, ''), 10);
    if (FECHAS_MAY_SWAP[nro] && m.fecha !== FECHAS_MAY_SWAP[nro]) {
      db.prepare('UPDATE movimientos SET fecha = ? WHERE id = ?').run(FECHAS_MAY_SWAP[nro], m.id);
      m.fecha = FECHAS_MAY_SWAP[nro];
    }
  }

  // 2. Rellenar fechas faltantes ('N/A' o vacías) usando las fechas de en medio
  for (let i = 0; i < movs.length; i++) {
    if (!movs[i].fecha || movs[i].fecha === 'N/A' || !/^\d{4}-\d{2}-\d{2}$/.test(movs[i].fecha)) {
      let prevF = null;
      for (let p = i - 1; p >= 0; p--) {
        if (movs[p].fecha && /^\d{4}-\d{2}-\d{2}$/.test(movs[p].fecha)) { prevF = movs[p].fecha; break; }
      }
      let nextF = null;
      for (let n = i + 1; n < movs.length; n++) {
        if (movs[n].fecha && /^\d{4}-\d{2}-\d{2}$/.test(movs[n].fecha)) { nextF = movs[n].fecha; break; }
      }
      const nuevaFecha = interpolateDate(prevF, nextF);
      db.prepare('UPDATE movimientos SET fecha = ? WHERE id = ?').run(nuevaFecha, movs[i].id);
      console.log(`  [${dbPath}] Boleta ${movs[i].comprobante}: N/A -> ${nuevaFecha} (entre ${prevF} y ${nextF})`);
      movs[i].fecha = nuevaFecha;
    }
  }

  const naLeft = db.prepare("SELECT count(*) as c FROM movimientos WHERE fecha IS NULL OR fecha = '' OR fecha = 'N/A'").get().c;
  console.log(`  [${dbPath}] Registros sin fecha restantes: ${naLeft}`);
}

fixDatesInDb('caja_institucional.db');
if (fs.existsSync('demo/caja_demo.db')) {
  fixDatesInDb('demo/caja_demo.db');
}

// Actualizar JSON oficial también para consistencia total
if (fs.existsSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json')) {
  const db = new DatabaseSync('caja_institucional.db');
  const mapFechas = new Map(db.prepare('SELECT comprobante, fecha FROM movimientos').all().map(r => [r.comprobante, r.fecha]));
  const arr = JSON.parse(fs.readFileSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json', 'utf8'));
  arr.forEach(item => {
    if (mapFechas.has(item.numero_recibo)) {
      item.fecha = mapFechas.get(item.numero_recibo);
    }
  });
  fs.writeFileSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json', JSON.stringify(arr, null, 2));
  console.log('  [JSON] 19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json actualizado con fechas completas.');
}
