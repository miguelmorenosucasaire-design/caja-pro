const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const db = new DatabaseSync('caja_institucional.db');

// 1. Vaciar transacciones y movimientos
db.prepare("DELETE FROM movimientos").run();
db.prepare("DELETE FROM abonos").run();
db.prepare("DELETE FROM deudas_estudiantes").run();

// 2. Resetear autoincrement de movimientos y comprobantes
try {
    db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('movimientos', 'abonos', 'deudas_estudiantes')").run();
} catch (e) {
    console.warn("sqlite_sequence reset:", e.message);
}

// 3. Resetear año 2026 en anios_lectivos a S/. 0.00
db.prepare("DELETE FROM anios_lectivos WHERE anio != 2026").run();
const estCount = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
db.prepare(`
    UPDATE anios_lectivos 
    SET estado = 'ACTIVO',
        fecha_cierre = NULL,
        saldo_inicial = 0.0,
        saldo_final = 0.0,
        total_ingresos = 0.0,
        total_egresos = 0.0,
        total_movimientos = 0,
        total_estudiantes = ?,
        backup_archivo = NULL,
        notas = 'Año Lectivo 2026 reiniciado con caja limpia en S/. 0.00'
    WHERE anio = 2026
`).run(estCount);

// 4. Asegurar configuración de año activo y correlativo inicial
db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', '000001')").run();

// 5. Optimizar SQLite
db.prepare("PRAGMA optimize").run();
db.prepare("VACUUM").run();

console.log("✔ Movimientos restantes:", db.prepare("SELECT COUNT(*) as c FROM movimientos").get().c);
console.log("✔ Balance total ingresos:", db.prepare("SELECT COALESCE(SUM(monto), 0) as s FROM movimientos").get().s);
console.log("✔ Estudiantes en padrón:", estCount);
console.log("✔ Carreras conservadas:", db.prepare("SELECT COUNT(*) as c FROM carreras").get().c);
console.log("✔ Docentes conservados:", db.prepare("SELECT COUNT(*) as c FROM docentes").get().c);
console.log("✔ Grupos conservados:", db.prepare("SELECT COUNT(*) as c FROM grupos").get().c);
console.log("✔ Año lectivo 2026:", db.prepare("SELECT * FROM anios_lectivos WHERE anio = 2026").get());
