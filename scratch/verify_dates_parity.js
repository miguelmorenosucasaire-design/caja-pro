const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

const dbProd = new DatabaseSync('caja_institucional.db');
const dbDemo = new DatabaseSync('demo/caja_demo.db');
const prodRows = dbProd.prepare('SELECT comprobante, fecha, nombre FROM movimientos ORDER BY CAST(comprobante AS INTEGER) ASC').all();
const demoRows = dbDemo.prepare('SELECT comprobante, fecha, nombre FROM movimientos ORDER BY CAST(comprobante AS INTEGER) ASC').all();

const mapProd = new Map(prodRows.map(r => [r.comprobante, r.fecha]));
const mapDemo = new Map(demoRows.map(r => [r.comprobante, r.fecha]));

let diffDemo = 0, invalidProd = 0, invalidDemo = 0;
for (const [comp, f] of mapProd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) invalidProd++;
  if (mapDemo.get(comp) !== f) diffDemo++;
}
for (const [, f] of mapDemo) if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) invalidDemo++;

console.log(`Prod valid=${prodRows.length} invalid=${invalidProd} | Demo diff=${diffDemo} invalid=${invalidDemo}`);

for (const f of ['19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', '23-OCT-_2026_INGRESO_100_.xlsx']) {
  const wb = XLSX.readFile(f);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'], { header: 1 }).slice(4).filter(r => r && r[0] && r[2]);
  let diffs = 0;
  rows.forEach(r => {
    const comp = String(parseInt(r[0], 10)).padStart(7, '0');
    if (mapProd.get(comp) !== String(r[1])) diffs++;
  });
  console.log(`Excel ${f}: rows=${rows.length} dateDiffs=${diffs}`);
}

for (const f of ['CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx', 'demo/CEPRO_Control_DEMO_ACTUALIZADO.xlsx']) {
  const wb = XLSX.readFile(f);
  const caja = XLSX.utils.sheet_to_json(wb.Sheets['CAJA_DIARIO']);
  const rec = XLSX.utils.sheet_to_json(wb.Sheets['RECURSOS_PROPIOS'], { header: 1 }).slice(4).filter(r => r && r[0]);
  let dCaja = 0, dRec = 0;
  caja.forEach(r => {
    const comp = String(r['N° Comprobante / Recibo']).padStart(7, '0');
    if (mapProd.get(comp) !== String(r['Fecha'])) dCaja++;
  });
  rec.forEach(r => {
    const comp = String(parseInt(r[0], 10)).padStart(7, '0');
    if (mapProd.get(comp) !== String(r[1])) dRec++;
  });
  console.log(`Excel ${f}: CAJA=${caja.length}(diffs=${dCaja}) RECURSOS=${rec.length}(diffs=${dRec})`);
}
