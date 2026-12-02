const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

console.log('Checking 19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json:');
if (fs.existsSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json')) {
    const data = JSON.parse(fs.readFileSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json', 'utf8'));
    console.log('Type of data:', Array.isArray(data) ? `Array with ${data.length} items` : typeof data);
    if (Array.isArray(data) && data.length > 0) {
        console.log('First item:', data[0]);
        console.log('Last item:', data[data.length - 1]);
    }
}

const backupFile = 'backups/Backup_Apertura_Anio_2027_CETPRO_2026-11-23_21-07-12.db';
if (fs.existsSync(backupFile)) {
    console.log('\nChecking backup:', backupFile);
    const dbBkp = new DatabaseSync(backupFile);
    const mCount = dbBkp.prepare('SELECT count(*) as c, sum(monto) as s FROM movimientos').get();
    console.log('Backup movimientos:', mCount);
    const eCount = dbBkp.prepare('SELECT count(*) as c FROM estudiantes').get();
    console.log('Backup estudiantes:', eCount);
    const maxRecibo = dbBkp.prepare('SELECT MAX(CAST(comprobante AS INTEGER)) as maxC FROM movimientos').get();
    console.log('Backup max comprobante:', maxRecibo);
    const last5 = dbBkp.prepare('SELECT * FROM movimientos ORDER BY id DESC LIMIT 5').all();
    console.log('Backup last 5:', JSON.stringify(last5, null, 2));
}
