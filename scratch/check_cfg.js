const { DatabaseSync } = require('node:sqlite');

const dbSrc = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');
const dbDst = new DatabaseSync('caja_institucional.db');

console.log('SRC configuracion:', dbSrc.prepare('SELECT * FROM configuracion').all());
console.log('DST configuracion:', dbDst.prepare('SELECT * FROM configuracion').all());
