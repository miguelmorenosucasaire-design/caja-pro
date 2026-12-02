const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

/**
 * Garantiza que todas las tablas base existan en cualquier archivo SQLite nuevo (incluyendo Demo).
 */
function asegurarTablasBase(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS docentes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL UNIQUE,
            carrera TEXT NOT NULL,
            email TEXT,
            telefono TEXT,
            especialidad TEXT,
            tipo_contrato TEXT DEFAULT 'Tiempo Completo',
            turno TEXT DEFAULT 'Mañana',
            cargo TEXT DEFAULT 'Docente'
        );

        CREATE TABLE IF NOT EXISTS estudiantes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo TEXT UNIQUE,
            nombre TEXT NOT NULL UNIQUE,
            carrera TEXT NOT NULL,
            ciclo TEXT DEFAULT 'Ciclo I',
            email TEXT,
            telefono TEXT,
            estado_academico TEXT DEFAULT 'Activo',
            grupo TEXT DEFAULT 'General',
            dni TEXT,
            turno TEXT,
            notas TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS movimientos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha TEXT NOT NULL,
            tipo TEXT NOT NULL,
            estado TEXT NOT NULL,
            rol TEXT NOT NULL,
            nombre TEXT NOT NULL,
            carrera TEXT NOT NULL,
            concepto TEXT NOT NULL,
            monto REAL NOT NULL,
            monto_total REAL DEFAULT 0,
            monto_abonado REAL DEFAULT 0,
            metodo_pago TEXT DEFAULT 'Efectivo',
            fecha_vencimiento TEXT,
            comprobante TEXT,
            notas TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            grupo TEXT DEFAULT 'General',
            encargado TEXT DEFAULT 'General',
            dni TEXT,
            turno TEXT,
            anio INTEGER DEFAULT 2026
        );

        CREATE TABLE IF NOT EXISTS abonos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            movimiento_id INTEGER NOT NULL,
            fecha TEXT NOT NULL,
            monto REAL NOT NULL,
            metodo_pago TEXT DEFAULT 'Efectivo',
            comprobante TEXT,
            notas TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(movimiento_id) REFERENCES movimientos(id)
        );

        CREATE TABLE IF NOT EXISTS grupos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL UNIQUE,
            carrera TEXT NOT NULL,
            encargado TEXT NOT NULL,
            turno TEXT DEFAULT 'Mañana',
            horario TEXT,
            aula_taller TEXT,
            descripcion TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS configuracion (
            clave TEXT PRIMARY KEY,
            valor TEXT
        );

        CREATE TABLE IF NOT EXISTS carreras (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT UNIQUE NOT NULL,
            codigo TEXT,
            descripcion TEXT,
            activo INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS deudas_estudiantes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            estudiante_id INTEGER,
            nombre TEXT NOT NULL,
            dni TEXT,
            telefono TEXT,
            carrera TEXT,
            grupo TEXT,
            concepto TEXT,
            monto_total REAL NOT NULL,
            monto_abonado REAL DEFAULT 0,
            monto_pendiente REAL NOT NULL,
            fecha_limite TEXT,
            estado TEXT DEFAULT 'Pendiente',
            notas TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tarifas_modulos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            carrera TEXT NOT NULL,
            modulo TEXT NOT NULL,
            costo REAL NOT NULL DEFAULT 150.00,
            descripcion TEXT
        );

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
        );

        CREATE INDEX IF NOT EXISTS idx_mov_anio ON movimientos(anio);
        CREATE INDEX IF NOT EXISTS idx_mov_fecha ON movimientos(fecha);
        CREATE INDEX IF NOT EXISTS idx_mov_tipo_estado ON movimientos(tipo, estado);
        CREATE INDEX IF NOT EXISTS idx_mov_comprobante ON movimientos(comprobante);
        CREATE INDEX IF NOT EXISTS idx_mov_carrera ON movimientos(carrera);
        CREATE INDEX IF NOT EXISTS idx_mov_nombre ON movimientos(nombre);
        CREATE INDEX IF NOT EXISTS idx_est_dni ON estudiantes(dni);
        CREATE INDEX IF NOT EXISTS idx_est_carrera ON estudiantes(carrera);
        CREATE INDEX IF NOT EXISTS idx_est_grupo ON estudiantes(grupo);
        CREATE INDEX IF NOT EXISTS idx_grupos_carrera ON grupos(carrera);
        CREATE INDEX IF NOT EXISTS idx_doc_nombre ON docentes(nombre);
    `);
}

/**
 * Pobla la base de datos Demo con datos ficticios realistas para pruebas de usuario y tests.
 */
function seedDemoDatabase(db, options = {}) {
    const reset = Boolean(options.reset);
    asegurarTablasBase(db);

    const existingStudents = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
    if (!reset && existingStudents > 0) {
        return { seeded: false, reason: 'already_populated', estudiantes: existingStudents };
    }

    const hoy = new Date().toISOString().split('T')[0];

    db.exec('BEGIN TRANSACTION');
    try {
        // Limpiar todas las tablas en modo reset
        db.exec(`
            DELETE FROM abonos;
            DELETE FROM movimientos;
            DELETE FROM deudas_estudiantes;
            DELETE FROM estudiantes;
            DELETE FROM grupos;
            DELETE FROM docentes;
            DELETE FROM carreras;
            DELETE FROM tarifas_modulos;
            DELETE FROM anios_lectivos;
            DELETE FROM configuracion;
            DELETE FROM sqlite_sequence;
        `);

        // 1. Configuración Demo
        const configs = [
            ['nombre_institucion', 'CETPRO SAN MIGUEL · VERSIÓN DEMO DE PRUEBAS'],
            ['ruc', '20999888777'],
            ['direccion', 'Av. Ejemplo 450, Juliaca — Entorno Demo'],
            ['campus', 'Campus Demo Pruebas'],
            ['telefono', '051-000000'],
            ['email', 'demo@cetpro-ejemplo.edu.pe'],
            ['serie_comprobante', 'B001'],
            ['correlativo_inicio', '0000001'],
            ['responsable_nombre', 'Usuario Demo / Tesorería'],
            ['responsable_cargo', 'Tesorería de Pruebas'],
            ['mensaje_pie', 'BOLETA DEMO DE PRUEBA — SIN VALIDEZ FISCAL NI CONTABLE REAL.'],
            ['moneda', 'S/.'],
            ['anio_activo', '2026']
        ];
        const stmtCfg = db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)");
        for (const [k, v] of configs) stmtCfg.run(k, v);

        // 2. Carreras
        const carreras = [
            ['Computación e Informática', 'ESP-01', 'Ofimática, diseño gráfico y redes'],
            ['Peluquería y Barbería', 'ESP-02', 'Estética capilar y barbería moderna'],
            ['Corte y Ensamblaje', 'ESP-03', 'Confección textil industrial'],
            ['Mecánica de Motos', 'ESP-04', 'Mantenimiento y reparación de vehículos menores'],
            ['Mecánica Automotriz', 'ESP-05', 'Diagnóstico y reparación automotriz'],
            ['Electricidad y Electrónica', 'ESP-06', 'Instalaciones eléctricas y tableros'],
            ['Carpintería Metálica', 'ESP-07', 'Soldadura y estructuras metálicas']
        ];
        const stmtCarr = db.prepare("INSERT INTO carreras (nombre, codigo, descripcion, activo) VALUES (?, ?, ?, 1)");
        for (const [nom, cod, desc] of carreras) stmtCarr.run(nom, cod, desc);

        // 3. Docentes ficticios
        const docentes = [
            ['QUISPE FLORES, Carlos Demo', 'Computación e Informática', 'carlos.demo@cetpro.test', '999111001', 'Ofimática y Sistemas', 'Tiempo Completo', 'Tarde', 'Docente'],
            ['MAMANI APAZA, Lucía Demo', 'Computación e Informática', 'lucia.demo@cetpro.test', '999111002', 'Diseño Digital', 'Tiempo Completo', 'Noche', 'Docente'],
            ['CONDORI VILCA, Rosa Demo', 'Peluquería y Barbería', 'rosa.demo@cetpro.test', '999111003', 'Cosmetología', 'Tiempo Completo', 'Mañana', 'Docente'],
            ['HUANCA TICONA, Mateo Demo', 'Corte y Ensamblaje', 'mateo.demo@cetpro.test', '999111004', 'Patronaje Industrial', 'Tiempo Completo', 'Tarde', 'Docente'],
            ['PARI CALLA, Jorge Demo', 'Mecánica de Motos', 'jorge.demo@cetpro.test', '999111005', 'Motores 2T/4T', 'Tiempo Completo', 'Mañana', 'Docente'],
            ['CALCINA ROJAS, Elena Demo', 'Electricidad y Electrónica', 'elena.demo@cetpro.test', '999111006', 'Instalaciones Domiciliarias', 'Tiempo Completo', 'Tarde', 'Docente'],
            ['ZAPANA CRUZ, Pedro Demo', 'Carpintería Metálica', 'pedro.demo@cetpro.test', '999111007', 'Soldadura MIG/TIG', 'Contratado', 'Sábado', 'Docente']
        ];
        const stmtDoc = db.prepare(`
            INSERT INTO docentes (nombre, carrera, email, telefono, especialidad, tipo_contrato, turno, cargo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const d of docentes) stmtDoc.run(...d);

        // 4. Grupos / Secciones
        const grupos = [
            ['Computación e Informática - Tarde (Demo)', 'Computación e Informática', 'QUISPE FLORES, Carlos Demo', 'Tarde', '14:00 - 18:00', 'Lab. Cómputo 1'],
            ['Computación e Informática - Noche (Demo)', 'Computación e Informática', 'MAMANI APAZA, Lucía Demo', 'Noche', '18:30 - 21:30', 'Lab. Cómputo 2'],
            ['Peluquería y Barbería - Mañana (Demo)', 'Peluquería y Barbería', 'CONDORI VILCA, Rosa Demo', 'Mañana', '08:30 - 12:30', 'Taller Estética'],
            ['Corte y Ensamblaje - Tarde (Demo)', 'Corte y Ensamblaje', 'HUANCA TICONA, Mateo Demo', 'Tarde', '14:00 - 18:00', 'Taller Textil'],
            ['Mecánica de Motos - Mañana (Demo)', 'Mecánica de Motos', 'PARI CALLA, Jorge Demo', 'Mañana', '08:30 - 12:30', 'Taller Motos'],
            ['Electricidad y Electrónica - Tarde (Demo)', 'Electricidad y Electrónica', 'CALCINA ROJAS, Elena Demo', 'Tarde', '14:00 - 18:00', 'Taller Eléctrico'],
            ['Carpintería Metálica - Sábado (Demo)', 'Carpintería Metálica', 'ZAPANA CRUZ, Pedro Demo', 'Sábado', '08:00 - 14:00', 'Taller Soldadura']
        ];
        const stmtGrp = db.prepare(`
            INSERT INTO grupos (nombre, carrera, encargado, turno, horario, aula_taller, descripcion)
            VALUES (?, ?, ?, ?, ?, ?, 'Grupo de demostración y pruebas')
        `);
        for (const g of grupos) stmtGrp.run(...g);

        // 5. Estudiantes ficticios (DNIs 90000001..90000016)
        const estudiantes = [
            ['DEM-001', 'ALVAREZ QUISPE, Sofía Demo', 'Computación e Informática', 'I', '999000001', 'Computación e Informática - Tarde (Demo)', '90000001', 'Tarde', 'Módulo 1 cancelado'],
            ['DEM-002', 'BENITES MAMANI, Diego Demo', 'Computación e Informática', 'I', '999000002', 'Computación e Informática - Tarde (Demo)', '90000002', 'Tarde', 'Módulos 1 y 2 completos'],
            ['DEM-003', 'CHURA APAZA, Valeria Demo', 'Computación e Informática', 'II', '999000003', 'Computación e Informática - Noche (Demo)', '90000003', 'Noche', 'Turno noche'],
            ['DEM-004', 'DELGADO CONDORI, Luis Demo', 'Peluquería y Barbería', 'I', '999000004', 'Peluquería y Barbería - Mañana (Demo)', '90000004', 'Mañana', ''],
            ['DEM-005', 'ESPINOZA VILCA, Carmen Demo', 'Peluquería y Barbería', 'I', '999000005', 'Peluquería y Barbería - Mañana (Demo)', '90000005', 'Mañana', 'Saldo pendiente módulo 2'],
            ['DEM-006', 'FERNANDEZ HUANCA, Raúl Demo', 'Corte y Ensamblaje', 'I', '999000006', 'Corte y Ensamblaje - Tarde (Demo)', '90000006', 'Tarde', ''],
            ['DEM-007', 'GOMEZ TICONA, Patricia Demo', 'Corte y Ensamblaje', 'II', '999000007', 'Corte y Ensamblaje - Tarde (Demo)', '90000007', 'Tarde', ''],
            ['DEM-008', 'HERRERA PARI, Andrés Demo', 'Mecánica de Motos', 'I', '999000008', 'Mecánica de Motos - Mañana (Demo)', '90000008', 'Mañana', ''],
            ['DEM-009', 'IBAÑEZ CALLA, Marco Demo', 'Mecánica de Motos', 'I', '999000009', 'Mecánica de Motos - Mañana (Demo)', '90000009', 'Mañana', 'Cuota pendiente'],
            ['DEM-010', 'JUAREZ CALCINA, Natalia Demo', 'Electricidad y Electrónica', 'I', '999000010', 'Electricidad y Electrónica - Tarde (Demo)', '90000010', 'Tarde', ''],
            ['DEM-011', 'LAURA ROJAS, Kevin Demo', 'Electricidad y Electrónica', 'II', '999000011', 'Electricidad y Electrónica - Tarde (Demo)', '90000011', 'Tarde', ''],
            ['DEM-012', 'MENDOZA ZAPANA, Paola Demo', 'Carpintería Metálica', 'I', '999000012', 'Carpintería Metálica - Sábado (Demo)', '90000012', 'Sábado', ''],
            ['DEM-013', 'NINA CRUZ, Fernando Demo', 'Carpintería Metálica', 'I', '999000013', 'Carpintería Metálica - Sábado (Demo)', '90000013', 'Sábado', 'Saldo pendiente'],
            ['DEM-014', 'ORTEGA FLORES, Gabriela Demo', 'Computación e Informática', 'I', '999000014', 'Computación e Informática - Noche (Demo)', '90000014', 'Noche', ''],
            ['DEM-015', 'QUISPE SALAS, Rodrigo Demo', 'Peluquería y Barbería', 'II', '999000015', 'Peluquería y Barbería - Mañana (Demo)', '90000015', 'Mañana', ''],
            ['DEM-016', 'RAMOS TORRES, Camila Demo', 'Computación e Informática', 'I', '999000016', 'Computación e Informática - Tarde (Demo)', '90000016', 'Tarde', 'Registrada hoy']
        ];
        const stmtEst = db.prepare(`
            INSERT INTO estudiantes (codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas)
            VALUES (?, ?, ?, ?, '', ?, 'ACTIVO', ?, ?, ?, ?)
        `);
        for (const e of estudiantes) stmtEst.run(...e);

        // 6. Movimientos Demo (Ingresos correlativos 0000001..0000017 + 1 Anulado + 3 Egresos Caja Chica)
        const movimientos = [
            // [fecha, tipo, estado, rol, nombre, carrera, concepto, monto, metodo, comprobante, notas, grupo, encargado, dni, turno]
            ['2026-03-10', 'Ingreso', 'Pagado', 'Estudiante', 'ALVAREZ QUISPE, Sofía Demo', 'Computación e Informática', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000001', 'Módulo I', 'Computación e Informática - Tarde (Demo)', 'QUISPE FLORES, Carlos Demo', '90000001', 'Tarde'],
            ['2026-03-15', 'Ingreso', 'Pagado', 'Estudiante', 'BENITES MAMANI, Diego Demo', 'Computación e Informática', 'Módulo 1 y Módulo 2', 300.00, 'Efectivo', '0000002', 'Módulos I y II completos', 'Computación e Informática - Tarde (Demo)', 'QUISPE FLORES, Carlos Demo', '90000002', 'Tarde'],
            ['2026-04-05', 'Ingreso', 'Pagado', 'Estudiante', 'CHURA APAZA, Valeria Demo', 'Computación e Informática', 'Aporte por Mantenimiento Módulo II', 150.00, 'Billetera Digital', '0000003', 'Módulo II (Yape)', 'Computación e Informática - Noche (Demo)', 'MAMANI APAZA, Lucía Demo', '90000003', 'Noche'],
            ['2026-04-12', 'Ingreso', 'Pagado', 'Estudiante', 'DELGADO CONDORI, Luis Demo', 'Peluquería y Barbería', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000004', 'Módulo I', 'Peluquería y Barbería - Mañana (Demo)', 'CONDORI VILCA, Rosa Demo', '90000004', 'Mañana'],
            ['2026-05-08', 'Ingreso', 'Pagado', 'Estudiante', 'ESPINOZA VILCA, Carmen Demo', 'Peluquería y Barbería', 'Aporte por Mantenimiento Módulo I', 100.00, 'Efectivo', '0000005', 'Adelanto Módulo I', 'Peluquería y Barbería - Mañana (Demo)', 'CONDORI VILCA, Rosa Demo', '90000005', 'Mañana'],
            ['2026-06-14', 'Ingreso', 'Pagado', 'Estudiante', 'FERNANDEZ HUANCA, Raúl Demo', 'Corte y Ensamblaje', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000006', 'Módulo I', 'Corte y Ensamblaje - Tarde (Demo)', 'HUANCA TICONA, Mateo Demo', '90000006', 'Tarde'],
            ['2026-07-09', 'Ingreso', 'Pagado', 'Estudiante', 'GOMEZ TICONA, Patricia Demo', 'Corte y Ensamblaje', 'Aporte por Mantenimiento Módulo II', 150.00, 'Transferencia Bancaria', '0000007', 'Módulo II', 'Corte y Ensamblaje - Tarde (Demo)', 'HUANCA TICONA, Mateo Demo', '90000007', 'Tarde'],
            ['2026-08-18', 'Ingreso', 'Pagado', 'Estudiante', 'HERRERA PARI, Andrés Demo', 'Mecánica de Motos', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000008', 'Módulo I', 'Mecánica de Motos - Mañana (Demo)', 'PARI CALLA, Jorge Demo', '90000008', 'Mañana'],
            ['2026-08-22', 'Ingreso', 'Pagado', 'Estudiante', 'IBAÑEZ CALLA, Marco Demo', 'Mecánica de Motos', 'Aporte por Mantenimiento Módulo I', 100.00, 'Efectivo', '0000009', 'Abono inicial', 'Mecánica de Motos - Mañana (Demo)', 'PARI CALLA, Jorge Demo', '90000009', 'Mañana'],
            ['2026-09-11', 'Ingreso', 'Pagado', 'Estudiante', 'JUAREZ CALCINA, Natalia Demo', 'Electricidad y Electrónica', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000010', 'Módulo I', 'Electricidad y Electrónica - Tarde (Demo)', 'CALCINA ROJAS, Elena Demo', '90000010', 'Tarde'],
            ['2026-09-25', 'Ingreso', 'Pagado', 'Estudiante', 'LAURA ROJAS, Kevin Demo', 'Electricidad y Electrónica', 'Certificado de Estudios', 50.00, 'Efectivo', '0000011', 'Certificado Módulo I', 'Electricidad y Electrónica - Tarde (Demo)', 'CALCINA ROJAS, Elena Demo', '90000011', 'Tarde'],
            ['2026-10-03', 'Ingreso', 'Anulado', 'Estudiante', 'BOLETA ANULADA (DEMO)', 'General', 'Anulado por error de digitación', 0.00, 'Efectivo', '0000012', 'ANULADO', 'General', 'General', '', ''],
            ['2026-10-14', 'Ingreso', 'Pagado', 'Estudiante', 'MENDOZA ZAPANA, Paola Demo', 'Carpintería Metálica', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000013', 'Módulo I', 'Carpintería Metálica - Sábado (Demo)', 'ZAPANA CRUZ, Pedro Demo', '90000012', 'Sábado'],
            ['2026-10-20', 'Ingreso', 'Pagado', 'Estudiante', 'NINA CRUZ, Fernando Demo', 'Carpintería Metálica', 'Aporte por Mantenimiento Módulo I', 50.00, 'Efectivo', '0000014', 'Primer abono', 'Carpintería Metálica - Sábado (Demo)', 'ZAPANA CRUZ, Pedro Demo', '90000013', 'Sábado'],
            ['2026-11-04', 'Ingreso', 'Pagado', 'Estudiante', 'ORTEGA FLORES, Gabriela Demo', 'Computación e Informática', 'Expedición de constancia de estudio', 20.00, 'Efectivo', '0000015', 'Constancia + FUT', 'Computación e Informática - Noche (Demo)', 'MAMANI APAZA, Lucía Demo', '90000014', 'Noche'],
            ['2026-11-12', 'Ingreso', 'Pagado', 'Estudiante', 'QUISPE SALAS, Rodrigo Demo', 'Peluquería y Barbería', 'Aporte por Mantenimiento Módulo II', 150.00, 'Billetera Digital', '0000016', 'Módulo II', 'Peluquería y Barbería - Mañana (Demo)', 'CONDORI VILCA, Rosa Demo', '90000015', 'Mañana'],
            [hoy, 'Ingreso', 'Pagado', 'Estudiante', 'RAMOS TORRES, Camila Demo', 'Computación e Informática', 'Aporte por Mantenimiento Módulo I', 150.00, 'Efectivo', '0000017', 'Módulo I (Pago de hoy)', 'Computación e Informática - Tarde (Demo)', 'QUISPE FLORES, Carlos Demo', '90000016', 'Tarde'],
            // Egresos de Caja Chica (gastos operativos de prueba)
            ['2026-10-18', 'Egreso', 'Pagado', 'General', 'Librería San Román (Demo)', 'General', 'Compra de útiles de escritorio y papel bond', 45.00, 'Efectivo', 'EGR-001', 'Caja Chica Operativa', 'General', 'Tesorería Demo', '', ''],
            ['2026-11-06', 'Egreso', 'Pagado', 'General', 'Distribuidora Limpieza (Demo)', 'General', 'Materiales e insumos de limpieza', 35.00, 'Efectivo', 'EGR-002', 'Mantenimiento aulas', 'General', 'Tesorería Demo', '', ''],
            [hoy, 'Egreso', 'Pagado', 'General', 'Servicio Internet Institucional (Demo)', 'General', 'Pago mensual de internet fibra óptica', 90.00, 'Efectivo', 'EGR-003', 'Gasto del día', 'General', 'Tesorería Demo', '', '']
        ];

        const stmtMov = db.prepare(`
            INSERT INTO movimientos (fecha, tipo, estado, rol, nombre, carrera, concepto, monto, monto_total, monto_abonado, metodo_pago, comprobante, notas, grupo, encargado, dni, turno, anio)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2026)
        `);
        for (const m of movimientos) {
            const montoTotal = m[7];
            const montoAbonado = (m[1] === 'Ingreso' && m[2] === 'Pagado') ? m[7] : 0;
            stmtMov.run(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], montoTotal, montoAbonado, m[8], m[9], m[10], m[11], m[12], m[13], m[14]);
        }

        // 7. Deudores de prueba (3 deudores activos para probar cobros y abonos)
        const getEstId = (nom) => {
            const row = db.prepare("SELECT id FROM estudiantes WHERE nombre = ?").get(nom);
            return row ? row.id : null;
        };

        const deudas = [
            [getEstId('ESPINOZA VILCA, Carmen Demo'), 'ESPINOZA VILCA, Carmen Demo', '90000005', '999000005', 'Peluquería y Barbería', 'Peluquería y Barbería - Mañana (Demo)', 'Saldo Módulo I y Kit', 150.00, 100.00, 50.00, '2026-11-30', 'Pendiente', 'Saldo pendiente de prueba'],
            [getEstId('IBAÑEZ CALLA, Marco Demo'), 'IBAÑEZ CALLA, Marco Demo', '90000009', '999000009', 'Mecánica de Motos', 'Mecánica de Motos - Mañana (Demo)', 'Saldo Módulo I Mecánica', 150.00, 100.00, 50.00, '2026-11-28', 'Pendiente', 'Vence pronto'],
            [getEstId('NINA CRUZ, Fernando Demo'), 'NINA CRUZ, Fernando Demo', '90000013', '999000013', 'Carpintería Metálica', 'Carpintería Metálica - Sábado (Demo)', 'Saldo Módulo I Soldadura', 150.00, 50.00, 100.00, '2026-11-20', 'Pendiente', 'Cuota vencida de ejemplo']
        ];
        const stmtDeuda = db.prepare(`
            INSERT INTO deudas_estudiantes (estudiante_id, nombre, dni, telefono, carrera, grupo, concepto, monto_total, monto_abonado, monto_pendiente, fecha_limite, estado, notas)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const d of deudas) stmtDeuda.run(...d);

        // 8. Tarifas por especialidad
        const stmtTar = db.prepare("INSERT INTO tarifas_modulos (carrera, modulo, costo, descripcion) VALUES (?, ?, ?, ?)");
        for (const [nom] of carreras) {
            stmtTar.run(nom, 'Módulo I', 150.00, 'Tarifa estándar Módulo I');
            stmtTar.run(nom, 'Módulo II', 150.00, 'Tarifa estándar Módulo II');
            stmtTar.run(nom, 'Módulo III', 150.00, 'Tarifa estándar Módulo III');
        }
        stmtTar.run('General', 'Certificado Oficial', 50.00, 'Emisión de Certificado');
        stmtTar.run('General', 'Constancia de Estudio', 20.00, 'Expedición de Constancia');
        stmtTar.run('General', 'FUT', 10.00, 'Formulario Único de Trámite');

        // 9. Año Lectivo 2026
        const stats2026 = db.prepare(`
            SELECT 
                COALESCE(SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as ing,
                COALESCE(SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as egr,
                COUNT(*) as cant
            FROM movimientos WHERE anio = 2026
        `).get();
        db.prepare(`
            INSERT INTO anios_lectivos (anio, estado, fecha_apertura, saldo_inicial, saldo_final, total_ingresos, total_egresos, total_estudiantes, total_movimientos, notas)
            VALUES (2026, 'ACTIVO', '2026-01-01', 0.0, ?, ?, ?, ?, ?, 'Año Lectivo 2026 (Entorno Demo)')
        `).run(stats2026.ing - stats2026.egr, stats2026.ing, stats2026.egr, estudiantes.length, stats2026.cant);

        db.exec('COMMIT');

        return {
            seeded: true,
            estudiantes: estudiantes.length,
            docentes: docentes.length,
            grupos: grupos.length,
            movimientos: movimientos.length,
            deudores: deudas.length,
            total_ingresos: stats2026.ing,
            total_egresos: stats2026.egr,
            saldo_neto: stats2026.ing - stats2026.egr
        };
    } catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }
}

// Ejecución directa por CLI: node demo/seed_demo.js
if (require.main === module) {
    const demoDir = __dirname;
    if (!fs.existsSync(demoDir)) fs.mkdirSync(demoDir, { recursive: true });
    const demoDbPath = path.join(demoDir, 'caja_demo.db');
    const db = new DatabaseSync(demoDbPath);
    const res = seedDemoDatabase(db, { reset: true });
    console.log('✅ Base de Datos Demo inicializada en:', demoDbPath);
    console.log(JSON.stringify(res, null, 2));
    db.close();
}

module.exports = {
    asegurarTablasBase,
    seedDemoDatabase
};
