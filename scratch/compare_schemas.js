const { DatabaseSync } = require('node:sqlite');

const dbSrc = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');
const dbDst = new DatabaseSync('caja_institucional.db');

const tables = ['carreras', 'docentes', 'grupos', 'configuracion', 'estudiantes', 'movimientos', 'deudas_estudiantes', 'tarifas_modulos', 'anios_lectivos'];

console.log('Comparing source and dest schemas...');
for (const t of tables) {
    const srcSql = dbSrc.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='${t}'`).get();
    const dstSql = dbDst.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='${t}'`).get();
    const match = srcSql && dstSql && (srcSql.sql === dstSql.sql);
    console.log(`Table ${t}: schema match = ${match}`);
    if (!match) {
        console.log('SRC:', srcSql ? srcSql.sql : 'missing');
        console.log('DST:', dstSql ? dstSql.sql : 'missing');
    }
}
