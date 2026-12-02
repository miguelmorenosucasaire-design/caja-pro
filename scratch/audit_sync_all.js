const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');
const fs = require('fs');

for (const dbFile of ['caja_institucional.db', 'demo/caja_demo.db', 'database.db']) {
  if (!fs.existsSync(dbFile)) continue;
  const db = new DatabaseSync(dbFile);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
  if (!tables.includes('movimientos')) {
    console.log(dbFile, 'tables:', tables);
    continue;
  }
  const movs = db.prepare('SELECT count(*) as c FROM movimientos').get().c;
  const ests = tables.includes('estudiantes') ? db.prepare('SELECT count(*) as c FROM estudiantes').get().c : -1;
  const ing = db.prepare("SELECT COALESCE(sum(monto),0) as s FROM movimientos WHERE tipo='Ingreso' AND estado='Pagado'").get().s;
  const egr = db.prepare("SELECT COALESCE(sum(monto),0) as s FROM movimientos WHERE tipo='Egreso' AND estado='Pagado'").get().s;
  const anul = db.prepare("SELECT count(*) as c FROM movimientos WHERE estado='Anulado'").get().c;
  const anios = tables.includes('anios_lectivos') ? db.prepare('SELECT anio, total_ingresos, total_estudiantes, total_movimientos, estado FROM anios_lectivos').all() : [];
  console.log('=== DB:', dbFile, '===');
  console.log({ movs, ests, ing, egr, anul, anios });
}

for (const xlFile of ['19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', '23-OCT-_2026_INGRESO_100_.xlsx', 'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx', 'demo/CEPRO_Control_DEMO_ACTUALIZADO.xlsx']) {
  if (!fs.existsSync(xlFile)) continue;
  const wb = XLSX.readFile(xlFile);
  console.log('=== EXCEL:', xlFile, 'sheets:', wb.SheetNames);
  for (const sName of ['RECAUDOS  INGRESOS CETPRO MICAE', 'CAJA_DIARIO', 'ESTUDIANTES', 'RECURSOS_PROPIOS', 'SIN PROGRAMA']) {
    if (!wb.Sheets[sName]) continue;
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1 });
    if (sName === 'RECAUDOS  INGRESOS CETPRO MICAE') {
      const valid = rows.slice(4).filter(r => r && r[0] && !isNaN(parseInt(r[0], 10)) && r[2] && String(r[2]).trim() !== '');
      const sum = valid.reduce((a, r) => a + (parseFloat(r[4]) || 0), 0);
      console.log('  sheet', sName, 'rows:', valid.length, 'sum:', sum);
    } else if (sName === 'RECURSOS_PROPIOS') {
      const valid = rows.slice(4).filter(r => r && r[0]);
      const sum = valid.reduce((a, r) => a + (parseFloat(r[4]) || 0), 0);
      console.log('  sheet', sName, 'rows:', valid.length, 'sum:', sum);
    } else if (sName === 'CAJA_DIARIO') {
      const json = XLSX.utils.sheet_to_json(wb.Sheets[sName]);
      const sum = json.reduce((a, r) => a + (r['Estado'] === 'Pagado' && r['Tipo Operación'] === 'Ingreso' ? (parseFloat(r['Monto Operación (S/.)']) || 0) : 0), 0);
      console.log('  sheet', sName, 'rows:', json.length, 'sumPagIng:', sum);
    } else {
      const json = XLSX.utils.sheet_to_json(wb.Sheets[sName]);
      console.log('  sheet', sName, 'rows:', json.length);
    }
  }
}

(async () => {
  for (const port of [5000, 5050]) {
    try {
      const estAll = await (await fetch('http://127.0.0.1:' + port + '/api/estudiantes')).json();
      const movsAll = await (await fetch('http://127.0.0.1:' + port + '/api/movimientos')).json();
      const sumEst = estAll.reduce((a, b) => a + (b.total_pagado || 0), 0);
      const sumMov = movsAll.reduce((a, b) => a + (b.tipo === 'Ingreso' && b.estado === 'Pagado' ? (b.monto || 0) : 0), 0);
      console.log(`=== API PORT ${port} === ests=${estAll.length} sumEst=${sumEst} movs=${movsAll.length} sumMov=${sumMov}`);
      // Find discrepancies in sumEst vs individual movs
      const over1 = estAll.filter(e => e.total_recibos > 1);
      if (over1.length > 0) console.log('  Estudiantes with >1 recibo:', over1.map(e => ({ id: e.id, cod: e.codigo, nom: e.nombre, pag: e.total_pagado, rec: e.total_recibos })));
    } catch (e) {
      console.log(`Port ${port} error:`, e.message);
    }
  }
})();
