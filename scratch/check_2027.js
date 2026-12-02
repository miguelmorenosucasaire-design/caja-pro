const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

console.log('anios_lectivos:', db.prepare('SELECT * FROM anios_lectivos').all());
console.log('movimientos con 2027:', db.prepare("SELECT * FROM movimientos WHERE strftime('%Y', fecha) = '2027' OR anio = 2027").all());
console.log('configuracion anio_activo:', db.prepare("SELECT * FROM configuracion WHERE clave = 'anio_activo'").all());
