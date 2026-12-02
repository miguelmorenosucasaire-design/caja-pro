const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

const db = new DatabaseSync('caja_institucional.db');
const estsDb = db.prepare('SELECT * FROM estudiantes ORDER BY id ASC').all();
console.log('Total estudiantes en DB:', estsDb.length);
const testEstInDb = estsDb.filter(e => (e.nombre || '').toLowerCase().includes('test'));
console.log('Estudiantes con test en DB:', testEstInDb.length);

const wb = XLSX.readFile('CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx');
['CAJA_DIARIO', 'ESTUDIANTES', 'RECURSOS_PROPIOS'].forEach(sh => {
    const ws = wb.Sheets[sh];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
    const tests = rows.filter(r => JSON.stringify(r).toLowerCase().includes('test'));
    console.log(`En Excel [${sh}] filas con test: ${tests.length}`);
    if (tests.length > 0) {
        console.log('  Ejemplo:', tests[0]);
    }
});
