const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const json = JSON.parse(fs.readFileSync('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json', 'utf8'));
const dbCierre = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');

const movs = dbCierre.prepare('SELECT * FROM movimientos ORDER BY id ASC').all();

console.log('JSON count:', json.length);
console.log('Movs count:', movs.length);

let totalSumJson = 0;
for (const j of json) {
    totalSumJson += (j.monto || 0);
}
console.log('JSON total sum:', totalSumJson);

const sumMontoMovs = dbCierre.prepare('SELECT sum(monto) as s FROM movimientos').get().s;
console.log('Movs total sum:', sumMontoMovs);

// Check if all receipts match
const missingInMovs = [];
for (const j of json) {
    const comp = j.numero_recibo;
    const m = movs.find(x => x.comprobante === comp);
    if (!m) {
        missingInMovs.push(comp);
    } else {
        if ((j.monto || 0) !== (m.monto || 0)) {
            console.log(`Mismatch amount for ${comp}: json=${j.monto} vs db=${m.monto}`);
        }
    }
}
console.log('Missing receipts in db:', missingInMovs);
