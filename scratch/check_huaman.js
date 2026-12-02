const xlsx = require('xlsx');

// Let's inspect the rows in PELUQUERIA Y BARBERIA or all rows in RECAUDOS
const wb = xlsx.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', { cellStyles: true });
const ws = wb.Sheets['PELUQUERIA Y BARBERIA'];
const rows = xlsx.utils.sheet_to_json(ws, { header: 1 });
rows.forEach((r, idx) => {
  if (r && r.length > 0) {
    const rStr = JSON.stringify(r);
    if (/huaman/i.test(rStr) || /654/i.test(rStr)) {
      console.log(`Row ${idx+1}:`, rStr);
    }
  }
});

const wsRecaudos = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rRecaudos = xlsx.utils.sheet_to_json(wsRecaudos, { header: 1 });
rRecaudos.forEach((r, idx) => {
  if (r && r.length > 0) {
    const rStr = JSON.stringify(r);
    if (/huaman/i.test(rStr) || /654/i.test(rStr)) {
      console.log(`Recaudos Row ${idx+1}:`, rStr);
    }
  }
});
