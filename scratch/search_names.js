const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const rows = db.prepare("SELECT id, nombre, dni, carrera, grupo FROM estudiantes WHERE nombre LIKE '%Huaman%' OR nombre LIKE '%Hancco%' OR nombre LIKE '%Nuñez%' OR nombre LIKE '%Nunez%'").all();
console.log(rows);
