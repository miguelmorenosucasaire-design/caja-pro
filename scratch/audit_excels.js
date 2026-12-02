const XLSX = require('xlsx');

const excels = [
    'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx',
    '23-OCT-_2026_INGRESO_100_.xlsx',
    '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx'
];

for (const path of excels) {
    console.log('\n======================================================');
    console.log('AUDITORÍA DE EXCEL: ' + path);
    console.log('======================================================');
    const wb = XLSX.readFile(path);
    console.log('Hojas (' + wb.SheetNames.length + '):', wb.SheetNames.join(', '));
    for (const s of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1 });
        console.log(`- ${s}: ${rows.length} filas`);
    }
}
