const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

console.log('--- ESTUDIANTES TABLE INFO ---');
console.log(db.prepare("PRAGMA table_info(estudiantes)").all());

console.log('--- MOVIMIENTOS TABLE INFO ---');
console.log(db.prepare("PRAGMA table_info(movimientos)").all());
