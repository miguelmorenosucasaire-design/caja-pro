const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');

const deudas = db.prepare('SELECT * FROM deudas_estudiantes').all();
console.log('Deudas en CIERRE_OFICIAL:', JSON.stringify(deudas, null, 2));

const movsDebe = db.prepare("SELECT * FROM movimientos WHERE notas LIKE '%debe%' OR notas LIKE '%cuenta%'").all();
console.log('Movs con debe/cuenta:', JSON.stringify(movsDebe, null, 2));
