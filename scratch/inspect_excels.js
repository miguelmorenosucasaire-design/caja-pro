const XLSX = require('xlsx');
const fs = require('fs');

const files = [
    'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx',
    '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx',
    '23-OCT-_2026_INGRESO_100_.xlsx'
];

for (const f of files) {
    if (fs.existsSync(f)) {
        console.log('=== ' + f + ' ===');
        const wb = XLSX.readFile(f);
        console.log('Sheet names:', wb.SheetNames);
        for (const sheet of wb.SheetNames) {
            const ws = wb.Sheets[sheet];
            const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
            console.log(`Sheet "${sheet}": ${data.length} rows`);
            if (data.length > 0) {
                console.log('Row 0:', data[0]);
                if (data.length > 1) console.log('Row 1:', data[1]);
                if (data.length > 2) console.log('Row 2:', data[2]);
                if (data.length > 3) console.log('Row 3:', data[3]);
                if (data.length > 4) console.log('Row 4:', data[4]);
            }
        }
    }
}
