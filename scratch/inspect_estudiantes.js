const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
console.log(db.prepare("SELECT sql FROM sqlite_master WHERE name = 'estudiantes'").get());
console.log(db.prepare("SELECT * FROM estudiantes LIMIT 2").all());
