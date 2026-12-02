const { execSync } = require('child_process');
const XLSX = require('xlsx');
for (const fname of ['19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', '23-OCT-_2026_INGRESO_100_.xlsx']) {
  const buf = execSync('git show 0c1b01d9:' + fname);
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false });
  const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true }).slice(4).filter(r => r && r[0] >= 601 && r[0] <= 852);
  console.log('=== GIT', fname, 'count:', rows.length);
  rows.filter(r => [607, 651, 667, 668, 669, 670, 709, 710, 711, 712, 713, 716, 717, 724, 725, 794, 795, 812, 816, 817, 818, 824, 838, 839, 840].includes(r[0])).forEach(r => {
    let dt = r[1];
    if (typeof dt === 'number') {
      const p = XLSX.SSF.parse_date_code(dt);
      dt = `${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')} (serial ${dt})`;
    }
    console.log(' ', r[0], '|', dt, '|', r[2]);
  });
}
