const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const db = new DatabaseSync('caja_institucional.db');

// 1. Vaciar estudiantes
db.prepare("DELETE FROM estudiantes").run();

// 2. Resetear autoincrement
try {
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'estudiantes'").run();
} catch (e) {
    console.warn("sqlite_sequence reset:", e.message);
}

// 3. Actualizar anios_lectivos
db.prepare("UPDATE anios_lectivos SET total_estudiantes = 0 WHERE anio = 2026").run();

// 4. Optimizar
db.prepare("PRAGMA optimize").run();
db.prepare("VACUUM").run();

console.log("✔ Estudiantes en DB:", db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c);
console.log("✔ anios_lectivos:", db.prepare("SELECT * FROM anios_lectivos").all());
