const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const grupos = db.prepare("SELECT nombre, encargado, turno, carrera FROM grupos").all();
console.log('Grupos:', grupos);

const docentes = db.prepare("SELECT nombre, carrera, turno FROM docentes").all();
console.log('Docentes:', docentes);
