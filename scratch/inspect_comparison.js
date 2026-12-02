const { DatabaseSync } = require('node:sqlite');

const dbCierre = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');
const dbCurrent = new DatabaseSync('caja_institucional.db');

console.log('=== TABLAS Y CONTEOS ===');
const tables = ['movimientos', 'estudiantes', 'docentes', 'carreras', 'grupos', 'configuracion', 'anios_lectivos'];

for (const t of tables) {
    let cCierre = 'N/A';
    let cCurrent = 'N/A';
    try {
        cCierre = dbCierre.prepare(`SELECT count(*) as c FROM ${t}`).get().c;
    } catch (e) { cCierre = e.message; }
    try {
        cCurrent = dbCurrent.prepare(`SELECT count(*) as c FROM ${t}`).get().c;
    } catch (e) { cCurrent = e.message; }
    console.log(`${t}: CIERRE=${cCierre} vs CURRENT=${cCurrent}`);
}

const sumCierre = dbCierre.prepare('SELECT sum(monto) as s FROM movimientos').get().s;
console.log('Suma movimientos CIERRE:', sumCierre);
