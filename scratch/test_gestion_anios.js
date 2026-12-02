const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

function testGestionAnios() {
    db.prepare(`
        CREATE TABLE IF NOT EXISTS anios_lectivos (
            anio INTEGER PRIMARY KEY,
            estado TEXT DEFAULT 'ACTIVO',
            fecha_apertura TEXT,
            fecha_cierre TEXT,
            saldo_inicial REAL DEFAULT 0.0,
            saldo_final REAL DEFAULT 0.0,
            total_ingresos REAL DEFAULT 0.0,
            total_egresos REAL DEFAULT 0.0,
            total_estudiantes INTEGER DEFAULT 0,
            total_movimientos INTEGER DEFAULT 0,
            backup_archivo TEXT,
            notas TEXT
        )
    `).run();

    const cols = db.prepare("PRAGMA table_info(movimientos)").all();
    if (!cols.some(c => c.name === 'anio')) {
        try {
            db.prepare("ALTER TABLE movimientos ADD COLUMN anio INTEGER DEFAULT 2026").run();
            console.log('Columna anio agregada a movimientos.');
        } catch (e) {
            console.warn('Error agregando columna anio:', e.message);
        }
    } else {
        console.log('Columna anio ya existe en movimientos.');
    }

    db.prepare(`
        UPDATE movimientos 
        SET anio = CAST(COALESCE(NULLIF(substr(fecha, 1, 4), 'N/A'), '2026') AS INTEGER)
        WHERE anio IS NULL OR anio = 0
    `).run();

    const exist2026 = db.prepare("SELECT anio FROM anios_lectivos WHERE anio = 2026").get();
    if (!exist2026) {
        const stats2026 = db.prepare(`
            SELECT 
                COALESCE(SUM(CASE WHEN tipo='Ingreso' THEN monto ELSE 0 END), 0) as ing,
                COALESCE(SUM(CASE WHEN tipo='Egreso' THEN monto ELSE 0 END), 0) as egr,
                COUNT(*) as cant_mov
            FROM movimientos WHERE anio = 2026 OR fecha LIKE '2026%'
        `).get();
        const estCount = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
        db.prepare(`
            INSERT INTO anios_lectivos (anio, estado, fecha_apertura, saldo_inicial, saldo_final, total_ingresos, total_egresos, total_estudiantes, total_movimientos, notas)
            VALUES (2026, 'ACTIVO', '2026-01-01', 0.0, ?, ?, ?, ?, ?, 'Año Lectivo y Fiscal 2026 Inicial')
        `).run(
            stats2026.ing - stats2026.egr,
            stats2026.ing,
            stats2026.egr,
            estCount,
            stats2026.cant_mov
        );
        console.log('Año 2026 registrado en anios_lectivos.');
    }

    const confAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
    if (!confAnio) {
        db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
        console.log('anio_activo configurado a 2026.');
    }

    const list = db.prepare("SELECT * FROM anios_lectivos").all();
    console.log('anios_lectivos:', list);
}

testGestionAnios();
