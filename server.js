// =====================================================================
// EDUCAJA PRO - CETPRO SAN MIGUEL (MICAELA BASTIDAS PUYUCAMA)
// SERVIDOR EN JAVASCRIPT (NODE.JS) CON SISTEMA DE RESPALDOS Y BASE DE DATOS
// =====================================================================
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { DatabaseSync } = require('node:sqlite');
const { exec } = require('node:child_process');

let XLSX;
try {
    XLSX = require('xlsx');
} catch (e) {
    console.warn('[ADVERTENCIA] Módulo xlsx no disponible:', e.message);
}

let AdmZip;
try {
    AdmZip = require('adm-zip');
} catch (e) {
    console.warn('[ADVERTENCIA] Módulo adm-zip no disponible:', e.message);
}

const isPkg = typeof process.pkg !== 'undefined';
const ROOT_DIR = isPkg ? path.dirname(process.execPath) : __dirname;

// Soporte de Entorno DEMO aislado (--demo o DEMO_MODE=1) para pruebas de test y usuario
const IS_DEMO = process.argv.includes('--demo') || process.env.DEMO_MODE === '1';
const PORT = Number(process.env.PORT) || (IS_DEMO ? 5050 : 5000);
const DATA_DIR = IS_DEMO ? path.join(ROOT_DIR, 'demo') : ROOT_DIR;
const DB_FILENAME = IS_DEMO ? 'caja_demo.db' : 'caja_institucional.db';
const DB_PATH = path.join(DATA_DIR, DB_FILENAME);
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const CIERRES_ANUALES_DIR = path.join(BACKUPS_DIR, 'cierres_anuales');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const EXCEL_FILENAME = IS_DEMO ? 'CEPRO_Control_DEMO_ACTUALIZADO.xlsx' : 'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx';
const EXCEL_PENDING_FILENAME = IS_DEMO ? 'CEPRO_Control_DEMO_PENDIENTE.xlsx' : 'CEPRO_Control_MICAELA_BASTIDAS_PENDIENTE.xlsx';
const EXCEL_PATH = path.join(DATA_DIR, EXCEL_FILENAME);

let HTML_FILE = path.join(ROOT_DIR, 'templates', 'index.html');
if (!fs.existsSync(HTML_FILE)) {
    HTML_FILE = path.join(__dirname, 'templates', 'index.html');
}

// Asegurar directorios
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });
if (!fs.existsSync(CIERRES_ANUALES_DIR)) fs.mkdirSync(CIERRES_ANUALES_DIR, { recursive: true });
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// Manejadores globales de estabilidad del servidor
process.on('uncaughtException', (err) => {
    console.error('[UNCAUGHT EXCEPTION]:', err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('[UNHANDLED REJECTION]:', reason);
});

// Conexión a SQLite y Optimización de Alto Rendimiento (WAL, Memory Cache, Indexes)
let db = new DatabaseSync(DB_PATH);

function optimizarBaseDeDatos(targetDb) {
    try {
        targetDb.exec(`
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA cache_size = -64000;
            PRAGMA temp_store = MEMORY;
            PRAGMA mmap_size = 268435456;
            PRAGMA foreign_keys = ON;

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
    } catch (e) {
        console.warn('[OPTIMIZACIÓN DB] Advertencia aplicando pragmas/indices:', e.message);
    }
}
optimizarBaseDeDatos(db);

// Cache en memoria y compresión GZIP de la interfaz HTML para carga ultrarrápida
let cachedHtmlContent = null;
let cachedHtmlGzip = null;
let lastHtmlMtime = 0;

function obtenerHtmlOptimizado() {
    try {
        if (!fs.existsSync(HTML_FILE)) return null;
        const stat = fs.statSync(HTML_FILE);
        if (!cachedHtmlContent || stat.mtimeMs > lastHtmlMtime) {
            cachedHtmlContent = fs.readFileSync(HTML_FILE, 'utf-8');
            cachedHtmlGzip = zlib.gzipSync(Buffer.from(cachedHtmlContent, 'utf-8'), { level: 6 });
            lastHtmlMtime = stat.mtimeMs;
        }
        return { raw: cachedHtmlContent, gzip: cachedHtmlGzip, mtime: lastHtmlMtime };
    } catch (e) {
        return null;
    }
}

// Asegurar esquema base y auto-sembrar datos de prueba si es entorno Demo vacío
let demoModule = null;
try {
    demoModule = require(path.join(__dirname, 'demo', 'seed_demo.js'));
    demoModule.asegurarTablasBase(db);
    optimizarBaseDeDatos(db);
    if (IS_DEMO) {
        demoModule.seedDemoDatabase(db, { reset: false });
    }
} catch (e) {
    if (IS_DEMO) {
        console.warn('[DEMO] No se pudo cargar módulo demo/seed_demo.js:', e.message);
    }
}

// Helper para calcular hash criptográfico SHA-256 de seguridad
function calcSHA256(filePath) {
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
}

// Inicializar tabla de configuración institucional
function asegurarTablaConfiguracion() {
    db.prepare(`
        CREATE TABLE IF NOT EXISTS configuracion (
            clave TEXT PRIMARY KEY,
            valor TEXT
        )
    `).run();
    const init = [
        ['nombre_institucion', 'CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA'],
        ['ruc', '20485938210'],
        ['direccion', 'Av. Costanera 1200, San Miguel, Lima'],
        ['campus', 'Campus Central San Miguel'],
        ['telefono', ''],
        ['email', ''],
        ['serie_comprobante', 'B001'],
        ['correlativo_inicio', '000203'],
        ['responsable_nombre', 'Dirección General y Tesorería'],
        ['responsable_cargo', 'Administración de Caja Institucional'],
        ['mensaje_pie', 'Comprobante oficial válido para control institucional interno.'],
        ['moneda', 'S/.']
    ];
    const stmt = db.prepare("INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)");
    for (const [k, v] of init) {
        stmt.run(k, v);
    }
}
asegurarTablaConfiguracion();

// Inicializar tabla de gestión multianual y ciclos lectivos
function asegurarGestionAnios() {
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

    // Comprobar si existe columna anio en movimientos
    const cols = db.prepare("PRAGMA table_info(movimientos)").all();
    if (!cols.some(c => c.name === 'anio')) {
        try {
            db.prepare("ALTER TABLE movimientos ADD COLUMN anio INTEGER DEFAULT 2026").run();
        } catch (e) {
            console.warn('[DB] Columna anio ya existe o no pudo agregarse:', e.message);
        }
    }
    // Poblar anio en base a la fecha de cada movimiento
    try {
        db.prepare(`
            UPDATE movimientos 
            SET anio = CAST(COALESCE(NULLIF(substr(fecha, 1, 4), 'N/A'), '2026') AS INTEGER)
            WHERE anio IS NULL OR anio = 0
        `).run();
    } catch (e) {}

    // Registrar año 2026 si no existe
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
    }

    // Comprobar si existe columna correlativo_inicio en anios_lectivos
    const colsAnios = db.prepare("PRAGMA table_info(anios_lectivos)").all();
    if (!colsAnios.some(c => c.name === 'correlativo_inicio')) {
        try {
            db.prepare("ALTER TABLE anios_lectivos ADD COLUMN correlativo_inicio TEXT DEFAULT '000001'").run();
        } catch (e) {}
    }

    // Configuración anio_activo
    const confAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
    if (!confAnio) {
        db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
    }

    // Valores por defecto editables para Identidad, Logo, Botones y Cuadritos de la Boleta
    const defaultsCfg = {
        nombre_corto_sidebar: 'CEPRO_MICAELA',
        subtitulo_sidebar: 'Gestión de Caja 2.0',
        ugel_boleta: 'Unidad de Gestión Educativa Local San Román',
        ie_boleta: 'Institución Educativa CETPRO Micaela Bastidas',
        sigla_escudo_boleta: 'CETPRO',
        lema_escudo_boleta: '“MICAELA BASTIDAS”',
        ciudad_boleta: 'Juliaca',
        logo_personalizado: '',
        botones_boleta_json: JSON.stringify([
            { id: 'btn_mod12', label: '+ Módulo 1 y Módulo 2', concepto: 'Módulo 1 y Módulo 2', precio: 0, categoria: 'frecuente', color: 'emerald', autoCuadro: 'mod1_2' },
            { id: 'btn_mod1', label: '+ Módulo I', concepto: 'Módulo I', precio: 0, categoria: 'frecuente', color: 'indigo', autoCuadro: 'mod1' },
            { id: 'btn_mod2', label: '+ Módulo II', concepto: 'Módulo II', precio: 0, categoria: 'frecuente', color: 'indigo', autoCuadro: 'mod2' },
            { id: 'btn_fut', label: '+ FUT', concepto: 'FUT', precio: 10, categoria: 'frecuente', color: 'amber', autoCuadro: 'fut' },
            { id: 'btn_aporte', label: '+ Aporte', concepto: 'Aporte por Mantenimiento', precio: 150, categoria: 'frecuente', color: 'emerald', autoCuadro: 'mod1' },
            { id: 'btn_pension', label: '+ Pensión', concepto: 'Pensión Mensual', precio: 100, categoria: 'frecuente', color: 'purple', autoCuadro: 'mod1' },
            { id: 'btn_deuda', label: '+ Cuota Deuda', concepto: 'Cuota Saldo Pendiente', precio: 0, categoria: 'frecuente', color: 'rose', autoCuadro: 'otros' },
            { id: 'btn_cert_mod', label: 'Certificado Modular', concepto: 'Certificado Modular', precio: 30, categoria: 'oficial', color: 'sky', autoCuadro: 'otros' },
            { id: 'btn_tit_aux', label: 'Título de Auxiliar Técnico', concepto: 'Título de Auxiliar Técnico', precio: 80, categoria: 'oficial', color: 'blue', autoCuadro: 'otros' },
            { id: 'btn_tit_tec', label: 'Título Técnico', concepto: 'Título Técnico', precio: 120, categoria: 'oficial', color: 'blue', autoCuadro: 'otros' },
            { id: 'btn_const_sit', label: 'Constancia de Situación Académica', concepto: 'Constancia de Situación Académica', precio: 20, categoria: 'oficial', color: 'teal', autoCuadro: 'constancia' },
            { id: 'btn_const_est', label: 'Constancia de Estudios (o de Matrícula)', concepto: 'Constancia de Estudios (o de Matrícula)', precio: 20, categoria: 'oficial', color: 'teal', autoCuadro: 'constancia' },
            { id: 'btn_const_egr', label: 'Constancia de Egresado', concepto: 'Constancia de Egresado', precio: 20, categoria: 'oficial', color: 'cyan', autoCuadro: 'constancia' },
            { id: 'btn_const_efsrt', label: 'Constancia de Experiencias Formativas (EFSRT / Prácticas)', concepto: 'Constancia de Experiencias Formativas (EFSRT / Prácticas)', precio: 20, categoria: 'oficial', color: 'cyan', autoCuadro: 'constancia' },
            { id: 'btn_ficha_mat', label: 'Ficha de Matrícula', concepto: 'Ficha de Matrícula', precio: 15, categoria: 'oficial', color: 'violet', autoCuadro: 'otros' },
            { id: 'btn_silabo', label: 'Sílabo visado', concepto: 'Sílabo visado', precio: 15, categoria: 'oficial', color: 'fuchsia', autoCuadro: 'otros' },
            { id: 'btn_cert_cap', label: 'Certificado de Capacitación / Actualización', concepto: 'Certificado de Capacitación / Actualización', precio: 25, categoria: 'oficial', color: 'sky', autoCuadro: 'otros' },
            { id: 'btn_record', label: 'Récord Académico (o Historial de Notas)', concepto: 'Récord Académico (o Historial de Notas)', precio: 20, categoria: 'oficial', color: 'indigo', autoCuadro: 'otros' },
            { id: 'btn_no_adeudo', label: 'Constancia de No Adeudo', concepto: 'Constancia de No Adeudo', precio: 15, categoria: 'oficial', color: 'emerald', autoCuadro: 'constancia' }
        ]),
        cuadros_boleta_json: JSON.stringify({
            mod1: { label: 'Módulo I', precio: 0 },
            mod2: { label: 'Módulo II', precio: 0 },
            mod3: { label: 'Módulo III', precio: 0 },
            mod4: { label: 'Módulo IV', precio: 0 },
            mod5: { label: 'Módulo V', precio: 0 },
            mod6: { label: 'Módulo VI', precio: 0 },
            mod7: { label: 'Módulo VII', precio: 0 },
            constancia: { label: '2.- Expedición de constancia de estudio', precio: 20 },
            fut: { label: '3.- FUT', precio: 10 },
            otros: { label: '4.- Otros', precio: 0 }
        })
    };
    const stmtDefCfg = db.prepare("INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)");
    for (const [k, v] of Object.entries(defaultsCfg)) {
        stmtDefCfg.run(k, String(v));
    }
}
asegurarGestionAnios();

// Helper único para calcular el próximo correlativo oficial de boleta por año lectivo
function obtenerProximoCorrelativoAnio(anioTarget = null) {
    const cfgAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
    const anioStr = String(anioTarget || (cfgAnio ? cfgAnio.valor : '2026')).trim();
    const anioInt = parseInt(anioStr, 10) || 2026;

    const rowAnio = db.prepare("SELECT correlativo_inicio FROM anios_lectivos WHERE anio = ?").get(anioInt);
    const cfgInicio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'correlativo_inicio'").get();
    const rawInicio = (rowAnio && rowAnio.correlativo_inicio) ? rowAnio.correlativo_inicio : (cfgInicio ? cfgInicio.valor : (anioInt === 2026 ? '000601' : '000001'));
    const inicioNum = parseInt(String(rawInicio).replace(/\D/g, ''), 10) || 1;
    const inicioPadded = String(inicioNum).padStart(7, '0');

    const rowMax = db.prepare(`
        SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro
        FROM movimientos
        WHERE (anio = ? OR substr(fecha, 1, 4) = ?)
          AND comprobante IS NOT NULL
          AND comprobante != ''
          AND comprobante NOT LIKE 'APER-%'
    `).get(anioInt, anioStr);

    const maxActual = (rowMax && rowMax.max_nro) ? Number(rowMax.max_nro) : 0;
    const nextNro = Math.max(maxActual, inicioNum - 1) + 1;
    const proximo = String(nextNro).padStart(7, '0');

    return {
        anio_activo: anioStr,
        correlativo_inicio: inicioPadded,
        inicio_numero: inicioNum,
        max_actual: maxActual,
        siguiente_numero: nextNro,
        proximo_comprobante: proximo
    };
}

// Helper único para localizar estudiante existente por DNI o nombre (evita duplicados continuantes)
function buscarEstudianteExistente(nombre, dni) {
    const dniClean = (dni || '').trim();
    if (dniClean && dniClean.length >= 6) {
        const byDni = db.prepare("SELECT * FROM estudiantes WHERE TRIM(COALESCE(dni, '')) = ? LIMIT 1").get(dniClean);
        if (byDni) return byDni;
    }
    const nomClean = (nombre || '').trim();
    if (nomClean) {
        const byNom = db.prepare("SELECT * FROM estudiantes WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?)) LIMIT 1").get(nomClean);
        if (byNom) return byNom;
    }
    return null;
}

// Inicializar tabla de carreras y especialidades técnicas
function asegurarTablaCarreras() {
    db.prepare(`
        CREATE TABLE IF NOT EXISTS carreras (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT UNIQUE NOT NULL,
            codigo TEXT,
            descripcion TEXT,
            activo INTEGER DEFAULT 1
        )
    `).run();

    const countCarreras = db.prepare("SELECT COUNT(*) as c FROM carreras").get().c;
    if (countCarreras === 0) {
        const carrerasEnUso = db.prepare(`
            SELECT DISTINCT carrera FROM (
                SELECT carrera FROM estudiantes WHERE carrera IS NOT NULL AND carrera != '' AND carrera != 'Sin Asignar (Pendiente)'
                UNION
                SELECT carrera FROM movimientos WHERE carrera IS NOT NULL AND carrera != '' AND carrera != 'General' AND carrera != 'Sin Asignar (Pendiente)' AND monto > 0
            )
            ORDER BY carrera ASC
        `).all();

        const stmt = db.prepare("INSERT OR IGNORE INTO carreras (nombre, codigo) VALUES (?, ?)");
        let codeNum = 1;
        for (const c of carrerasEnUso) {
            const code = `ESP-${String(codeNum++).padStart(2, '0')}`;
            stmt.run(c.carrera, code);
        }
    }

    // Garantizar que Dirección Institucional siempre exista y esté protegida
    db.prepare("INSERT OR IGNORE INTO carreras (nombre, codigo, descripcion) VALUES ('Dirección Institucional', 'DIR-01', 'Dirección General e Institucional (Protegida)')").run();
}
asegurarTablaCarreras();

// -------------------------------------------------------------
// TABLAS PARA CONTROL DE DEUDORES, TARIFAS Y PAPELERA DE SECCIONES
// -------------------------------------------------------------
function asegurarTablasDeudoresYTarifas() {
    db.prepare(`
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
        )
    `).run();

    db.prepare(`
        CREATE TABLE IF NOT EXISTS tarifas_modulos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            carrera TEXT NOT NULL,
            modulo TEXT NOT NULL,
            costo REAL NOT NULL DEFAULT 150.00,
            descripcion TEXT
        )
    `).run();

    // Papelera / Respaldo de Secciones Eliminadas (recuperar o eliminar para siempre)
    db.prepare(`
        CREATE TABLE IF NOT EXISTS secciones_eliminadas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            grupo_id_original INTEGER,
            nombre TEXT NOT NULL,
            carrera TEXT,
            encargado TEXT,
            turno TEXT,
            horario TEXT,
            aula_taller TEXT,
            descripcion TEXT,
            estudiantes_ids TEXT DEFAULT '[]',
            eliminado_en DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `).run();

    // Solo existen Módulo I y Módulo II (eliminar cualquier residuo de Módulo III o IV)
    db.prepare("DELETE FROM tarifas_modulos WHERE LOWER(modulo) LIKE '%iii%' OR LOWER(modulo) LIKE '%iv%' OR LOWER(modulo) LIKE '%módulo 3%' OR LOWER(modulo) LIKE '%módulo 4%' OR LOWER(modulo) LIKE '%modulo 3%' OR LOWER(modulo) LIKE '%modulo 4%'").run();

    const countTarifas = db.prepare('SELECT COUNT(*) as c FROM tarifas_modulos').get().c;
    if (countTarifas === 0) {
        const carreras = db.prepare("SELECT DISTINCT nombre FROM carreras WHERE nombre NOT LIKE '%Sin Asignar%'").all();
        const insertTarifa = db.prepare('INSERT INTO tarifas_modulos (carrera, modulo, costo, descripcion) VALUES (?, ?, ?, ?)');
        for (const c of carreras) {
            insertTarifa.run(c.nombre, 'Módulo I', 150.00, 'Costo oficial módulo 1');
            insertTarifa.run(c.nombre, 'Módulo II', 150.00, 'Costo oficial módulo 2');
        }
        insertTarifa.run('General', 'Certificado Oficial', 50.00, 'Emisión de Certificado');
        insertTarifa.run('General', 'Constancia de Estudio', 20.00, 'Expedición de Constancia');
        insertTarifa.run('General', 'FUT', 10.00, 'Formulario Único de Trámite');
    }

    // Asegurar que estudiantes permita registros según el Excel oficial sin restricción UNIQUE en nombre
    try {
        const sqlEst = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='estudiantes'").get();
        if (sqlEst && sqlEst.sql && sqlEst.sql.includes('nombre TEXT NOT NULL UNIQUE')) {
            db.exec(`
                CREATE TABLE IF NOT EXISTS estudiantes_temp_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    codigo TEXT,
                    nombre TEXT NOT NULL,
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
                INSERT OR IGNORE INTO estudiantes_temp_new SELECT id, codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas FROM estudiantes;
                DROP TABLE estudiantes;
                ALTER TABLE estudiantes_temp_new RENAME TO estudiantes;
            `);
        }
    } catch (e) {
        console.warn('Advertencia migrando esquema de estudiantes:', e.message);
    }
}
asegurarTablasDeudoresYTarifas();

// -------------------------------------------------------------
// SINCRONIZACIÓN AUTOMÁTICA CON LOS EXCEL OFICIALES DEL USUARIO
// -------------------------------------------------------------
function limpiarTextoSinDuplicadosExcel(texto, carrera = '', concepto = '') {
    const raw = String(texto || '').trim();
    if (!raw) return '';
    if (raw.toLowerCase() === 'anulado') return 'Anulado';

    let limpio = raw
        .replace(/\(([^)]+)\)/g, (full, inner) => {
            const inNorm = inner.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
            const carNorm = String(carrera || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
            if (carNorm && (inNorm.includes(carNorm) || carNorm.includes(inNorm))) return '';
            if (/computaci|peluquer|barber|corte|ensambl|mec[aá]nic|mot|automot|carpinter|electr/i.test(inNorm)) return '';
            return full;
        })
        .replace(/\s{2,}/g, ' ')
        .trim();

    const normKey = (s) => {
        let k = String(s || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
        k = k.replace(/\bmodulo\s*1\s*y\s*(modulo\s*)?2\b/g, 'mod1y2')
             .replace(/\bmodulo\s*i\s*y\s*(modulo\s*)?ii\b/g, 'mod1y2')
             .replace(/\bmodulo\s*ii\b/g, 'mod2')
             .replace(/\bmodulo\s*2\b/g, 'mod2')
             .replace(/\bmodulo\s*i\b/g, 'mod1')
             .replace(/\bmodulo\s*1\b/g, 'mod1');
        return k;
    };

    const carNormAll = String(carrera || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const concKey = normKey(concepto);
    const segs = limpio.split(/\s+-\s+|\s*·\s*/).map(s => s.trim()).filter(Boolean);
    const seen = new Set();
    const out = [];

    for (const seg of segs) {
        const k = normKey(seg);
        if (!k) continue;
        if (carNormAll && k === carNormAll) continue;
        if (concKey && k === concKey && segs.length > 1) continue;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(seg);
    }

    return out.join(' - ').trim();
}

function formatearModuloParaExcel(concepto) {
    const raw = (concepto || '').trim();
    if (!raw) return 'MODULO I';
    const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if ((norm.includes('MODULO 1') || norm.includes('MODULO I')) && (norm.includes('MODULO 2') || norm.includes('MODULO II') || norm.includes('Y 2') || norm.includes('Y II'))) {
        return 'MODULO I Y II';
    }
    if (norm.includes('MODULO 2') || norm.includes('MODULO II')) return 'MODULO II';
    if (norm.includes('MODULO 1') || norm.includes('MODULO I')) return 'MODULO I';
    if (norm.includes('CONSTANCIA')) return 'CONSTANCIA';
    if (norm.includes('CERTIFICADO')) return 'CERTIFICADO';
    if (norm.includes('TITUL')) return 'TITULO';
    if (norm.includes('CONVENIO')) return 'CONVENIO';
    if (norm.includes('FUT')) return 'FUT';
    return raw.toUpperCase();
}

function sincronizarExcelUsuarioOficialCompleto() {
    if (IS_DEMO || !XLSX) return false; // En Modo Demo nunca tocar archivos Excel reales de producción
    let anySynced = false;
    try {
        const movs = db.prepare(`
            SELECT m.*,
                   COALESCE(
                       (SELECT e.telefono FROM estudiantes e WHERE e.codigo = 'EST-' || printf('%06d', CAST(REPLACE(REPLACE(m.comprobante, 'N°', ''), ' ', '') AS INTEGER)) AND NULLIF(TRIM(e.telefono), '') IS NOT NULL LIMIT 1),
                       ''
                   ) as est_tel
            FROM movimientos m
            WHERE m.tipo = 'Ingreso'
            ORDER BY CAST(REPLACE(REPLACE(m.comprobante, 'N°', ''), ' ', '') AS INTEGER) ASC, m.id ASC
        `).all();

        const progSheetMap = {
            'Corte y Ensamblaje': { sheet: 'CORTE ENSAMBL', prog: 'CORTE ENSAMBL..' },
            'Computación e Informática': { sheet: 'COMPUTACION INFORMATICA', prog: 'COMPUTACION INFORMATICA' },
            'Mecánica de Motos': { sheet: 'MOTOS', prog: 'MOTOS' },
            'Mecánica de Motos y Vehículo Afines': { sheet: 'MOTOS', prog: 'MOTOS' },
            'Mecánica de Motos y Vehículos Afines': { sheet: 'MOTOS', prog: 'MOTOS' },
            'Electricidad y Electrónica': { sheet: 'ELECTRONICA', prog: 'ELECTRONICA' },
            'Mantenimiento de Sistemas Eléctricos': { sheet: 'ELECTRONICA', prog: 'ELECTRONICA' },
            'Carpintería Metálica': { sheet: 'CARPINTERIA METALICA', prog: 'CARPINTERIA METALICA' },
            'Peluquería y Barbería': { sheet: 'PELUQUERIA Y BARBERIA', prog: 'PELUQUERIA  Y BARBERIA' },
            'Mecánica Automotriz': { sheet: 'AUTOMOTORIZ', prog: 'AUTOMOTORIZ' },
            'Sin Asignar (Pendiente)': { sheet: 'SIN PROGRAMA', prog: 'SIN PROGRAMA' }
        };

        const excelTargets = [
            path.join(ROOT_DIR, '23-OCT-_2026_INGRESO_100_.xlsx'),
            path.join(ROOT_DIR, '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx')
        ];

        for (const excelUserPath of excelTargets) {
            if (!fs.existsSync(excelUserPath)) continue;
            try {
                const wb = XLSX.readFile(excelUserPath);
                const generalData = [
                    ['CETPRO "MICAELA BASTIDAS " 2026 INGRESOS RECURSOS PROPIOS'],
                    [],
                    [],
                    ['N° RECIBO', 'FECHA', 'APELLIDOS NOMBRES', 'PROGRAMA DE ESTUDIO', 'MONTO', 'MODULO', 'TURNO', 'DNI', 'N° CEL.', 'OBSERV. ']
                ];

                const perSheetData = {};
                for (const sName of Object.values(progSheetMap).map(x => x.sheet)) {
                    perSheetData[sName] = [
                        ['CETPRO "MICAELA BASTIDAS " 2026 INGRESOS RECURSOS PROPIOS'],
                        [],
                        [],
                        ['N° RECIBO', 'FECHA', 'APELLIDOS NOMBRES', 'PROGRAMA DE ESTUDIO', 'MONTO', 'MODULO', 'TURNO', 'DNI', 'N° CEL.', 'OBSERV. ']
                    ];
                }

                for (const m of movs) {
                    const nro = parseInt(String(m.comprobante || '').replace(/\D/g, ''), 10) || m.id;
                    const fecha = m.fecha || '';
                    let nom = m.nombre || '';
                    const mapping = progSheetMap[m.carrera] || { sheet: 'SIN PROGRAMA', prog: (m.carrera || 'SIN PROGRAMA').toUpperCase() };
                    let prog = mapping.prog;

                    if (m.estado === 'Anulado') {
                        nom = nom.includes('ANULADO') ? nom : (nom + ' (ANULADO)');
                        prog = 'ANULADO';
                    }
                    const monto = m.monto || 0;
                    const modulo = formatearModuloParaExcel(m.concepto);
                    const turno = (m.turno || '').toUpperCase();
                    const dni = (m.dni || '').trim();
                    const cel = (m.est_tel || '').trim();
                    const obs = limpiarTextoSinDuplicadosExcel(m.notas, m.carrera, m.concepto);

                    const row = [nro, fecha, nom, prog, monto, modulo, turno, dni, cel, obs];
                    generalData.push(row);

                    const sName = mapping.sheet;
                    if (perSheetData[sName]) {
                        perSheetData[sName].push(row);
                    }
                }

                const lastNro = movs.length > 0 ? (parseInt(String(movs[movs.length - 1].comprobante || '').replace(/\D/g, ''), 10) || 810) : 810;
                for (let i = 1; i <= 10; i++) {
                    generalData.push([lastNro + i, '', '', '', '', '', '', '', '', '']);
                }

                wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'] = XLSX.utils.aoa_to_sheet(generalData);
                for (const [sName, sRows] of Object.entries(perSheetData)) {
                    if (wb.Sheets[sName]) {
                        wb.Sheets[sName] = XLSX.utils.aoa_to_sheet(sRows);
                    }
                }

                XLSX.writeFile(wb, excelUserPath);
                anySynced = true;
            } catch (fileErr) {
                console.warn('[SINCRONIZAR EXCEL USUARIO]', path.basename(excelUserPath), fileErr.message);
            }
        }
        return anySynced;
    } catch (e) {
        console.warn('[SINCRONIZAR EXCEL USUARIO] Error:', e.message);
        return false;
    }
}


function obtenerConfiguracion() {
    try {
        const rows = db.prepare("SELECT clave, valor FROM configuracion").all();
        const cfg = {};
        for (const r of rows) {
            cfg[r.clave] = r.valor;
        }
        return cfg;
    } catch (e) {
        return {};
    }
}

function guardarConfiguracion(datos) {
    const stmt = db.prepare("INSERT INTO configuracion (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor");
    for (const [k, v] of Object.entries(datos)) {
        if (typeof v === 'string' || typeof v === 'number') {
            stmt.run(k, String(v));
        } else if (v !== null && v !== undefined && typeof v === 'object') {
            stmt.run(k, JSON.stringify(v));
        }
    }
}

// Helper para parsear cuerpo JSON de peticiones POST/PUT
function parseBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        const MAX_BODY = 10 * 1024 * 1024; // 10MB límite para evitar denegación de servicio
        req.on('data', chunk => {
            body += chunk.toString();
            if (body.length > MAX_BODY) {
                req.destroy();
                reject(new Error('Payload Too Large'));
            }
        });
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (err) {
                resolve({});
            }
        });
        req.on('error', err => reject(err));
    });
}

// Helper para leer cuerpo binario crudo (para subida de archivos de respaldo)
function readRawBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', chunk => chunks.push(chunk));
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', err => reject(err));
    });
}

// Helper para responder JSON
function sendJSON(res, data, status = 200) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    res.end(JSON.stringify(data));
}

// Helper para crear un respaldo físico completo con integridad criptográfica SHA-256
function generarRespaldoCompleto(motivo = "Exportacion") {
    const ahora = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timestamp = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}_${pad(ahora.getHours())}-${pad(ahora.getMinutes())}-${pad(ahora.getSeconds())}`;
    
    // 1. Copia de Seguridad de los Datos del Sistema (SQLite .db con firma criptográfica SHA-256)
    const dbFileName = `Backup_${motivo}_CETPRO_${timestamp}.db`;
    const dbDest = path.join(BACKUPS_DIR, dbFileName);
    fs.copyFileSync(DB_PATH, dbDest);
    const dbHash = calcSHA256(dbDest);
    fs.writeFileSync(`${dbDest}.sha256`, `${dbHash} *${dbFileName}\nFecha: ${ahora.toISOString()}\nSeguridad: SHA-256 Verificado`);

    // 2. Llenar y sincronizar automáticamente el Libro Excel Oficial (.xlsx) con todos los datos en disco
    guardarLibroExcelEnDisco();

    const dbStat = fs.statSync(dbDest);
    return {
        timestamp,
        dbFile: dbFileName,
        dbSize: dbStat.size,
        sha256_db: dbHash
    };
}

// Generador dinámico del Libro Excel (.xlsx) Multi-Hoja Oficial CETPRO
function _xmlEscape(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function _colIdxToLetters(idx) {
    let n = idx + 1;
    let res = '';
    while (n > 0) {
        const rem = (n - 1) % 26;
        res = String.fromCharCode(65 + rem) + res;
        n = Math.floor((n - 1) / 26);
    }
    return res;
}

function _injectInstitutionalStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;S/. &quot;#,##0.00"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF0E4D37"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0E4D37"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0E4D37"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium7" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
}

function aplicarTablasYEstilosDinamicosExcel(filePath, sheetsMeta) {
    if (!AdmZip || !fs.existsSync(filePath)) return;
    try {
        const zip = new AdmZip(filePath);
        zip.updateFile('xl/styles.xml', Buffer.from(_injectInstitutionalStylesXml(), 'utf8'));

        let ctXml = zip.readAsText('[Content_Types].xml');
        const tblMeta = sheetsMeta || [];

        tblMeta.forEach((meta, idx) => {
            const sheetEntryName = `xl/worksheets/sheet${meta.sheetIndex}.xml`;
            if (!zip.getEntry(sheetEntryName)) return;
            let sXml = zip.readAsText(sheetEntryName);

            const headerRow = meta.headerRow || 1;
            const freezeRef = `A${headerRow + 1}`;
            const viewBlock = `<sheetViews><sheetView tabSelected="${meta.sheetIndex === 1 ? '1' : '0'}" workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="${freezeRef}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`;
            if (/<sheetViews>[\s\S]*?<\/sheetViews>/.test(sXml)) {
                sXml = sXml.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, viewBlock);
            } else {
                sXml = sXml.replace(/<sheetFormatPr/, viewBlock + '<sheetFormatPr');
            }

            // Aplicar estilos por fila/celda sin alterar fórmulas ni valores
            sXml = sXml.replace(/<row\b([^>]*)>([\s\S]*?)<\/row>/g, (fullRow, rowAttrs, rowInner) => {
                const rMatch = rowAttrs.match(/\br="(\d+)"/);
                const rNum = rMatch ? parseInt(rMatch[1], 10) : 0;
                const styledInner = rowInner.replace(/<c\b([^>]*)>/g, (fullC, cAttrs) => {
                    const colMatch = cAttrs.match(/\br="([A-Z]+)\d+"/);
                    const colLet = colMatch ? colMatch[1] : '';
                    let styleIdx = 3;
                    if (meta.isResumen) {
                        if (rNum === 1 || rNum === 15) styleIdx = 1;
                        else if (rNum === 7 || rNum === 16) styleIdx = 2;
                        else if (meta.summaryHighlightRows && meta.summaryHighlightRows.includes(rNum) && colLet === 'B') styleIdx = 6;
                        else if (meta.currencyCols && meta.currencyCols.includes(colLet) && rNum >= 8) styleIdx = (rNum >= 8 && rNum <= 10 || rNum >= 17) ? 4 : 3;
                        else if (rNum < 7) styleIdx = 0;
                    } else if (rNum < headerRow) {
                        styleIdx = rNum === 1 ? 1 : 0;
                    } else if (rNum === headerRow) {
                        styleIdx = 2;
                    } else if (meta.currencyCols && meta.currencyCols.includes(colLet)) {
                        styleIdx = 4;
                    } else if (meta.centerCols && meta.centerCols.includes(colLet)) {
                        styleIdx = 5;
                    }
                    const cleaned = cAttrs.replace(/\s*s="\d+"/, '');
                    return styleIdx > 0 ? `<c${cleaned} s="${styleIdx}">` : `<c${cleaned}>`;
                });
                return `<row${rowAttrs}>${styledInner}</row>`;
            });

            // Inyectar Tabla Dinámica nativa de Excel (ListObject) si corresponde
            if (meta.tableName && meta.endRow >= headerRow + 1 && meta.headers && meta.headers.length > 0) {
                const tblNum = idx + 1;
                const lastColLet = _colIdxToLetters(meta.headers.length - 1);
                const tblRef = `A${headerRow}:${lastColLet}${meta.endRow}`;
                const usedCols = new Set();
                const colDefs = meta.headers.map((h, ci) => {
                    let cname = String(h || `Columna${ci + 1}`).trim() || `Columna${ci + 1}`;
                    while (usedCols.has(cname.toLowerCase())) cname += ` ${ci + 1}`;
                    usedCols.add(cname.toLowerCase());
                    return `<tableColumn id="${ci + 1}" name="${_xmlEscape(cname)}"/>`;
                }).join('');

                const tableXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${tblNum}" name="${_xmlEscape(meta.tableName)}" displayName="${_xmlEscape(meta.tableName)}" ref="${tblRef}" totalsRowShown="0">
  <autoFilter ref="${tblRef}"/>
  <tableColumns count="${meta.headers.length}">${colDefs}</tableColumns>
  <tableStyleInfo name="TableStyleMedium7" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>
</table>`;

                const tblEntry = `xl/tables/table${tblNum}.xml`;
                zip.addFile(tblEntry, Buffer.from(tableXml, 'utf8'));

                const overrideTag = `<Override PartName="/${tblEntry}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`;
                if (!ctXml.includes(`/${tblEntry}`)) {
                    ctXml = ctXml.replace('</Types>', overrideTag + '</Types>');
                }

                const relsPath = `xl/worksheets/_rels/sheet${meta.sheetIndex}.xml.rels`;
                const rId = `rIdTbl${tblNum}`;
                const relTag = `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table${tblNum}.xml"/>`;
                if (zip.getEntry(relsPath)) {
                    let rXml = zip.readAsText(relsPath);
                    if (!rXml.includes(rId)) rXml = rXml.replace('</Relationships>', relTag + '</Relationships>');
                    zip.updateFile(relsPath, Buffer.from(rXml, 'utf8'));
                } else {
                    const newRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relTag}</Relationships>`;
                    zip.addFile(relsPath, Buffer.from(newRels, 'utf8'));
                }

                // Quitar autoFilter suelto de worksheet (lo gestiona la Tabla) y anexar tableParts al final
                sXml = sXml.replace(/<autoFilter[^>]*\/>/g, '');
                const tblPartXml = `<tableParts count="1"><tablePart r:id="${rId}"/></tableParts>`;
                if (!sXml.includes('<tableParts')) {
                    sXml = sXml.replace('</worksheet>', tblPartXml + '</worksheet>');
                }
            }

            zip.updateFile(sheetEntryName, Buffer.from(sXml, 'utf8'));
        });

        zip.updateFile('[Content_Types].xml', Buffer.from(ctXml, 'utf8'));
        zip.writeZip(filePath);
    } catch (oxErr) {
        console.warn('[EXCEL OPENXML DESIGN] Advertencia aplicando estilos/tablas dinámicas:', oxErr.message);
    }
}

function generarLibroExcelActualizado(anioFiltro = null) {
    if (!XLSX) return null;
    const wb = XLSX.utils.book_new();
    const cfg = obtenerConfiguracion();
    const anioNumFiltro = (anioFiltro !== null && anioFiltro !== undefined && String(anioFiltro).trim() !== '' && String(anioFiltro) !== 'TODOS')
        ? parseInt(anioFiltro, 10)
        : null;
    const whereMovAnio = anioNumFiltro ? ` AND (anio = ${anioNumFiltro} OR substr(fecha, 1, 4) = '${anioNumFiltro}')` : '';

    // 1. Pre-consultar datos reales de las tablas
    const st = db.prepare(`
        SELECT 
            SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END) as ing,
            SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END) as egr
        FROM movimientos
        WHERE 1=1 ${whereMovAnio}
    `).get();

    const ing = st.ing || 0;
    const egr = st.egr || 0;
    const totalAlumnos = db.prepare('SELECT COUNT(*) as c FROM estudiantes').get().c;
    const totalDocentes = db.prepare('SELECT COUNT(*) as c FROM docentes').get().c;
    const totalGrupos = db.prepare('SELECT COUNT(*) as c FROM grupos').get().c;

    // 2. Hoja CAJA_DIARIO (TODAS las operaciones en vivo sin duplicación de palabras)
    const rawMovs = db.prepare(`
        SELECT id, fecha, comprobante, concepto, rol, nombre, carrera, grupo, encargado, tipo, monto, metodo_pago, estado, notas
        FROM movimientos
        WHERE 1=1 ${whereMovAnio}
        ORDER BY fecha DESC, id DESC
    `).all();
    const movs = rawMovs.map(m => ({
        'N° Operación': m.id,
        'Fecha': m.fecha || '',
        'N° Comprobante / Recibo': m.comprobante || '',
        'Concepto / Detalle de Pago': limpiarTextoSinDuplicadosExcel(m.concepto, m.carrera, '') || (m.concepto || ''),
        'Rol Persona': m.rol || '',
        'Persona / Responsable': m.nombre || '',
        'Programa Oficial / Especialidad': m.carrera || '',
        'Sección / Taller': m.grupo || '',
        'Docente Encargado': m.encargado || '',
        'Tipo Operación': m.tipo || '',
        'Monto Operación (S/.)': Number(m.monto || 0),
        'Medio de Pago': m.metodo_pago || '',
        'Estado': m.estado || '',
        'Observaciones / Notas': limpiarTextoSinDuplicadosExcel(m.notas, m.carrera, m.concepto)
    }));

    // 3. Hoja ESTUDIANTES (sin jalar datos de otros alumnos ni inventar turnos en blanco)
    const rawEsts = db.prepare(`
        SELECT 
            e.id,
            e.codigo,
            e.nombre,
            COALESCE(NULLIF(e.carrera, ''), '') as carrera,
            COALESCE(NULLIF(e.grupo, ''), '') as grupo,
            e.ciclo,
            COALESCE(NULLIF(e.dni, ''), '') as dni,
            COALESCE(NULLIF(e.telefono, ''), '') as telefono,
            COALESCE(NULLIF(e.turno, ''), '') as turno,
            COALESCE(
                (SELECT m.monto FROM movimientos m WHERE e.codigo GLOB 'EST-[0-9]*' AND m.comprobante = printf('%07d', CAST(REPLACE(e.codigo, 'EST-', '') AS INTEGER)) AND m.tipo='Ingreso' AND m.estado='Pagado' ${anioNumFiltro ? `AND (m.anio = ${anioNumFiltro} OR substr(m.fecha, 1, 4) = '${anioNumFiltro}')` : ''} LIMIT 1),
                (SELECT SUM(m.monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND m.tipo='Ingreso' AND m.estado='Pagado' ${anioNumFiltro ? `AND (m.anio = ${anioNumFiltro} OR substr(m.fecha, 1, 4) = '${anioNumFiltro}')` : ''}),
                0
            ) as total_pagado,
            COALESCE(
                (SELECT m.monto FROM movimientos m WHERE e.codigo GLOB 'EST-[0-9]*' AND m.comprobante = printf('%07d', CAST(REPLACE(e.codigo, 'EST-', '') AS INTEGER)) AND m.tipo='Ingreso' AND m.estado='Pendiente' ${anioNumFiltro ? `AND (m.anio = ${anioNumFiltro} OR substr(m.fecha, 1, 4) = '${anioNumFiltro}')` : ''} LIMIT 1),
                (SELECT SUM(m.monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND m.tipo='Ingreso' AND m.estado='Pendiente' ${anioNumFiltro ? `AND (m.anio = ${anioNumFiltro} OR substr(m.fecha, 1, 4) = '${anioNumFiltro}')` : ''}),
                0
            ) as saldo_pendiente,
            e.estado_academico,
            e.notas
        FROM estudiantes e
        ORDER BY e.nombre ASC
    `).all();
    const ests = rawEsts.map(e => ({
        'N°': e.id,
        'Código Matrícula': e.codigo || '',
        'Apellidos y Nombres del Estudiante': e.nombre || '',
        'DNI': e.dni || '',
        'Celular': e.telefono || '',
        'Especialidad / Carrera': e.carrera || '',
        'Sección Asignada': e.grupo || '',
        'Turno': e.turno || '',
        'Ciclo / Módulo': e.ciclo || '',
        'Total Pagado (S/.)': Number(e.total_pagado || 0),
        'Saldo Pendiente (S/.)': Number(e.saldo_pendiente || 0),
        'Estado Académico': e.estado_academico || 'Activo',
        'Observaciones': limpiarTextoSinDuplicadosExcel(e.notas, e.carrera, '')
    }));

    // 4. Hoja DOCENTES
    const docs = db.prepare(`
        SELECT 
            d.id as [N°],
            d.nombre as [Apellidos y Nombres],
            d.cargo as [Cargo / Rol],
            d.carrera as [Programa Oficial / Área],
            d.turno as [Turno],
            d.especialidad as [Especialidad Técnica / Funciones],
            d.telefono as [Teléfono / Celular],
            d.tipo_contrato as [Tipo Contrato],
            COALESCE((SELECT SUM(m.monto) FROM movimientos m WHERE (LOWER(m.encargado) = LOWER(d.nombre) OR LOWER(m.nombre) = LOWER(d.nombre)) AND m.tipo='Egreso' AND m.estado='Pagado'), 0) as [Honorarios Pagados (S/.)],
            COALESCE((SELECT SUM(m.monto) FROM movimientos m WHERE LOWER(m.encargado) = LOWER(d.nombre) AND m.tipo='Ingreso' AND m.estado='Pagado'), 0) as [Ingresos Generados (S/.)]
        FROM docentes d
        ORDER BY d.id ASC
    `).all();

    // 5. Hoja SECCIONES
    const grps = db.prepare(`
        SELECT 
            g.id as [N°],
            g.nombre as [Sección / Grupo],
            g.carrera as [Programa Oficial],
            g.turno as [Turno Oficial],
            g.encargado as [Docente Encargado],
            g.horario as [Horario de Clases],
            g.aula_taller as [Aula / Taller],
            (SELECT COUNT(*) FROM estudiantes e WHERE e.grupo = g.nombre) as [Estudiantes Matriculados],
            COALESCE((SELECT SUM(m.monto) FROM movimientos m WHERE m.grupo = g.nombre AND m.tipo='Ingreso' AND m.estado='Pagado'), 0) as [Total Recaudado (S/.)]
        FROM grupos g
        ORDER BY g.carrera ASC, g.turno ASC
    `).all();

    const maxCajaRow = Math.max(2, movs.length + 1);
    const maxEstRow = Math.max(2, ests.length + 1);
    const maxDocRow = Math.max(2, docs.length + 1);
    const maxSecRow = Math.max(2, grps.length + 1);

    // 1. Hoja RESUMEN EJECUTIVO con FÓRMULAS VIVAS conectadas a las tablas
    const resumenAOA = [
        [cfg.nombre_institucion || 'CETPRO PÚBLICO "MICAELA BASTIDAS PUYUCAWA" - SAN MIGUEL / JULIACA'],
        [`RUC: ${cfg.ruc || '-'} · Campus/Sede: ${cfg.campus || '-'} · Dirección: ${cfg.direccion || '-'}`],
        ['CONTROL FINANCIERO, CONTABLE Y ACADÉMICO - REPORTE DINÁMICO'],
        ['Tablas conectadas mediante fórmulas vivas (SUMIFS / COUNTA / Balance Automático)'],
        ['Última Actualización:', new Date().toLocaleString('es-PE')],
        [],
        ['INDICADOR FINANCIERO / ACADÉMICO', 'VALOR EN VIVO', 'UNIDAD'],
        ['Total Ingresos Recaudados (Caja)', { t: 'n', v: ing, f: `SUMIFS(CAJA_DIARIO!K2:K${maxCajaRow},CAJA_DIARIO!J2:J${maxCajaRow},"Ingreso",CAJA_DIARIO!M2:M${maxCajaRow},"Pagado")` }, 'PEN (S/.)'],
        ['Total Egresos / Gastos Operativos', { t: 'n', v: egr, f: `SUMIFS(CAJA_DIARIO!K2:K${maxCajaRow},CAJA_DIARIO!J2:J${maxCajaRow},"Egreso",CAJA_DIARIO!M2:M${maxCajaRow},"Pagado")` }, 'PEN (S/.)'],
        ['Balance Neto Disponible en Caja', { t: 'n', v: ing - egr, f: 'B8-B9' }, 'PEN (S/.)'],
        ['Total Estudiantes Registrados', { t: 'n', v: totalAlumnos, f: `COUNTA(ESTUDIANTES!C2:C${maxEstRow})` }, 'Alumnos'],
        ['Planta Docente Oficial', { t: 'n', v: totalDocentes, f: `COUNTA(DOCENTES!B2:B${maxDocRow})` }, 'Docentes'],
        ['Secciones y Talleres Activos', { t: 'n', v: totalGrupos, f: `COUNTA(SECCIONES!B2:B${maxSecRow})` }, 'Secciones'],
        [],
        ['DESGLOSE DINÁMICO POR ESPECIALIDAD / PROGRAMA (FÓRMULAS EN VIVO)'],
        ['Especialidad / Programa', 'Recibos Pagados', 'Total Recaudado (S/.)']
    ];

    const carrerasResumen = db.prepare(`
        SELECT DISTINCT carrera FROM movimientos
        WHERE carrera IS NOT NULL AND carrera != '' AND carrera != 'Anulado' AND tipo = 'Ingreso' AND estado = 'Pagado' ${whereMovAnio}
        ORDER BY carrera ASC
    `).all();
    const carStartRow = 17;
    carrerasResumen.forEach((cr, idx) => {
        const rIdx = carStartRow + idx;
        const cntVal = rawMovs.filter(m => m.carrera === cr.carrera && m.tipo === 'Ingreso' && m.estado === 'Pagado').length;
        const sumVal = rawMovs.filter(m => m.carrera === cr.carrera && m.tipo === 'Ingreso' && m.estado === 'Pagado').reduce((a, b) => a + Number(b.monto || 0), 0);
        resumenAOA.push([
            cr.carrera,
            { t: 'n', v: cntVal, f: `COUNTIFS(CAJA_DIARIO!G$2:G$${maxCajaRow},A${rIdx},CAJA_DIARIO!J$2:J$${maxCajaRow},"Ingreso",CAJA_DIARIO!M$2:M$${maxCajaRow},"Pagado")` },
            { t: 'n', v: sumVal, f: `SUMIFS(CAJA_DIARIO!K$2:K$${maxCajaRow},CAJA_DIARIO!G$2:G$${maxCajaRow},A${rIdx},CAJA_DIARIO!J$2:J$${maxCajaRow},"Ingreso",CAJA_DIARIO!M$2:M$${maxCajaRow},"Pagado")` }
        ]);
    });
    if (carrerasResumen.length > 0) {
        const carEndRow = carStartRow + carrerasResumen.length - 1;
        resumenAOA.push([
            'TOTAL CONSOLIDADO',
            { t: 'n', v: rawMovs.filter(m => m.tipo === 'Ingreso' && m.estado === 'Pagado').length, f: `SUM(B${carStartRow}:B${carEndRow})` },
            { t: 'n', v: ing, f: `SUM(C${carStartRow}:C${carEndRow})` }
        ]);
    }

    const wsResumen = XLSX.utils.aoa_to_sheet(resumenAOA);
    wsResumen['!cols'] = [{ wch: 44 }, { wch: 20 }, { wch: 24 }];
    wsResumen['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 18 }, { hpt: 18 }, { hpt: 18 }, { hpt: 10 }, { hpt: 24 }];
    XLSX.utils.book_append_sheet(wb, wsResumen, 'RESUMEN');

    const wsCaja = XLSX.utils.json_to_sheet(movs);
    wsCaja['!cols'] = [
        { wch: 11 }, { wch: 12 }, { wch: 15 }, { wch: 24 }, { wch: 12 }, { wch: 32 },
        { wch: 28 }, { wch: 30 }, { wch: 26 }, { wch: 13 }, { wch: 16 }, { wch: 15 }, { wch: 11 }, { wch: 30 }
    ];
    wsCaja['!rows'] = [{ hpt: 26 }];
    XLSX.utils.book_append_sheet(wb, wsCaja, 'CAJA_DIARIO');

    const wsEst = XLSX.utils.json_to_sheet(ests);
    wsEst['!cols'] = [
        { wch: 8 }, { wch: 16 }, { wch: 34 }, { wch: 12 }, { wch: 13 }, { wch: 28 },
        { wch: 32 }, { wch: 11 }, { wch: 13 }, { wch: 16 }, { wch: 16 }, { wch: 15 }, { wch: 28 }
    ];
    wsEst['!rows'] = [{ hpt: 26 }];
    XLSX.utils.book_append_sheet(wb, wsEst, 'ESTUDIANTES');

    const wsDocs = XLSX.utils.json_to_sheet(docs);
    wsDocs['!cols'] = [{ wch: 8 }, { wch: 30 }, { wch: 18 }, { wch: 26 }, { wch: 12 }, { wch: 28 }, { wch: 15 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
    wsDocs['!rows'] = [{ hpt: 26 }];
    XLSX.utils.book_append_sheet(wb, wsDocs, 'DOCENTES');

    let wsGrps;
    const grpHeaders = ['N°', 'Sección / Grupo', 'Programa Oficial', 'Turno Oficial', 'Docente Encargado', 'Horario de Clases', 'Aula / Taller', 'Estudiantes Matriculados', 'Total Recaudado (S/.)'];
    if (grps && grps.length > 0) {
        wsGrps = XLSX.utils.json_to_sheet(grps);
    } else {
        wsGrps = XLSX.utils.aoa_to_sheet([
            grpHeaders,
            ['(Sin secciones registradas aún)']
        ]);
    }
    wsGrps['!cols'] = [{ wch: 8 }, { wch: 32 }, { wch: 26 }, { wch: 13 }, { wch: 26 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 18 }];
    wsGrps['!rows'] = [{ hpt: 26 }];
    XLSX.utils.book_append_sheet(wb, wsGrps, 'SECCIONES');

    // 6. Hoja OFICIAL INGRESOS RECURSOS PROPIOS (Sin jalar DNI/Teléfono de otros ni repetir módulo/carrera)
    const recHeaders = ['N° RECIBO', 'FECHA', 'APELLIDOS NOMBRES', 'PROGRAMA DE ESTUDIO', 'MONTO', 'MODULO', 'TURNO', 'DNI', 'N° CEL.', 'OBSERV.'];
    const recursosPropiosAOA = [
        [`CETPRO "MICAELA BASTIDAS " ${anioNumFiltro || '2026'} INGRESOS RECURSOS PROPIOS`],
        [],
        [],
        recHeaders
    ];
    const whereRecAnio = anioNumFiltro ? ` AND (m.anio = ${anioNumFiltro} OR substr(m.fecha, 1, 4) = '${anioNumFiltro}')` : '';
    const recMovs = db.prepare(`
        SELECT 
            m.comprobante,
            m.fecha,
            m.nombre,
            m.carrera,
            m.monto,
            m.concepto,
            m.turno,
            COALESCE(NULLIF(m.dni, ''), '') as dni,
            COALESCE(
                (SELECT e.telefono FROM estudiantes e WHERE e.codigo = 'EST-' || printf('%06d', CAST(REPLACE(REPLACE(m.comprobante, 'N°', ''), ' ', '') AS INTEGER)) AND NULLIF(TRIM(e.telefono), '') IS NOT NULL LIMIT 1),
                ''
            ) as telefono,
            m.notas
        FROM movimientos m
        WHERE m.tipo = 'Ingreso' ${whereRecAnio}
        ORDER BY CAST(REPLACE(m.comprobante, 'N°', '') AS INTEGER) ASC, m.id ASC
    `).all();

    recMovs.forEach(r => {
        let nro = r.comprobante ? parseInt(String(r.comprobante).replace(/\D/g, ''), 10) : '';
        recursosPropiosAOA.push([
            nro || r.comprobante,
            r.fecha || '',
            r.nombre || '',
            (r.carrera || '').toUpperCase(),
            r.monto || 0,
            formatearModuloParaExcel(r.concepto),
            (r.turno || '').toUpperCase(),
            r.dni || '',
            r.telefono || '',
            limpiarTextoSinDuplicadosExcel(r.notas, r.carrera, r.concepto)
        ]);
    });
    const wsRecursos = XLSX.utils.aoa_to_sheet(recursosPropiosAOA);
    wsRecursos['!cols'] = [{ wch: 11 }, { wch: 12 }, { wch: 32 }, { wch: 28 }, { wch: 13 }, { wch: 16 }, { wch: 11 }, { wch: 12 }, { wch: 13 }, { wch: 26 }];
    wsRecursos['!rows'] = [{ hpt: 24 }, { hpt: 10 }, { hpt: 10 }, { hpt: 24 }];
    XLSX.utils.book_append_sheet(wb, wsRecursos, 'RECURSOS_PROPIOS');

    wb._dynamicTablesMeta = [
        { sheetIndex: 1, isResumen: true, headerRow: 7, summaryHighlightRows: [10], currencyCols: ['B', 'C'] },
        { sheetIndex: 2, tableName: 'TablaCajaDiario', headerRow: 1, endRow: maxCajaRow, headers: Object.keys(movs[0] || { 'N° Operación': 1 }), currencyCols: ['K'], centerCols: ['A', 'B', 'C', 'E', 'J', 'M'] },
        { sheetIndex: 3, tableName: 'TablaEstudiantes', headerRow: 1, endRow: maxEstRow, headers: Object.keys(ests[0] || { 'N°': 1 }), currencyCols: ['J', 'K'], centerCols: ['A', 'B', 'D', 'E', 'H', 'I', 'L'] },
        { sheetIndex: 4, tableName: 'TablaDocentes', headerRow: 1, endRow: maxDocRow, headers: Object.keys(docs[0] || { 'N°': 1 }), currencyCols: ['I', 'J'], centerCols: ['A', 'E', 'G'] },
        { sheetIndex: 5, tableName: 'TablaSecciones', headerRow: 1, endRow: maxSecRow, headers: grpHeaders, currencyCols: ['I'], centerCols: ['A', 'D', 'H'] },
        { sheetIndex: 6, tableName: 'TablaRecursosPropios', headerRow: 4, endRow: 4 + recMovs.length, headers: recHeaders, currencyCols: ['E'], centerCols: ['A', 'B', 'G', 'H', 'I'] }
    ];

    return wb;
}

// =====================================================================
// GESTOR DE CONCURRENCIA Y COLA BLINDADA DE ESCRITURA EN EXCEL (FASE 2)
// =====================================================================
let excelWriteQueuePending = false;
let excelWriteRetryTimer = null;
let excelWriteStats = {
    totalWrites: 0,
    successfulWrites: 0,
    failedAttempts: 0,
    lastWriteTime: null,
    lastError: null,
    isLocked: false
};

function guardarLibroExcelEnDisco() {
    try {
        const wb = generarLibroExcelActualizado();
        if (!wb || !XLSX) return null;

        const outPath = EXCEL_PATH;
        
        try {
            XLSX.writeFile(wb, outPath);
            if (wb._dynamicTablesMeta) {
                aplicarTablasYEstilosDinamicosExcel(outPath, wb._dynamicTablesMeta);
            }
            excelWriteStats.totalWrites++;
            excelWriteStats.successfulWrites++;
            excelWriteStats.lastWriteTime = new Date().toISOString();
            excelWriteStats.lastError = null;
            excelWriteStats.isLocked = false;
            
            if (excelWriteRetryTimer) {
                clearTimeout(excelWriteRetryTimer);
                excelWriteRetryTimer = null;
            }
            excelWriteQueuePending = false;
            try { sincronizarExcelUsuarioOficialCompleto(); } catch(e) { console.error(e); }
            return outPath;
        } catch (fileErr) {
            excelWriteStats.failedAttempts++;
            excelWriteStats.lastError = fileErr.message;
            excelWriteStats.isLocked = (fileErr.code === 'EBUSY' || fileErr.code === 'EPERM');
            
            console.warn(`[CONCURRENCIA EXCEL] Archivo bloqueado o en uso (${fileErr.code || fileErr.message}). Guardando copia de contingencia y reintentando automáticamente en 3s...`);
            
            try {
                const tempPath = path.join(DATA_DIR, EXCEL_PENDING_FILENAME);
                XLSX.writeFile(wb, tempPath);
            } catch (e) {}

            if (!excelWriteRetryTimer) {
                excelWriteQueuePending = true;
                excelWriteRetryTimer = setTimeout(() => {
                    excelWriteRetryTimer = null;
                    console.log('[CONCURRENCIA EXCEL] Reintentando escritura en Excel...');
                    guardarLibroExcelEnDisco();
                }, 3000);
            }
            return null;
        }
    } catch (err) {
        console.error('Error al generar o guardar Excel en disco:', err);
    }
    return null;
}

// =====================================================================
// RECONCILIACIÓN E HIDRATACIÓN DESDE BASE REAL DE EXCEL (RECURSOS PROPIOS)
// =====================================================================
function reconciliarSistemaConExcelOficial(customExcelPath) {
    if (!XLSX) throw new Error('Módulo XLSX no disponible');
    const excelFile = customExcelPath || path.join(ROOT_DIR, '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
    if (!fs.existsSync(excelFile)) {
        throw new Error('Archivo Excel oficial de Recursos Propios no encontrado en: ' + excelFile);
    }
    const wb = XLSX.readFile(excelFile);
    const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
    if (!ws) {
        throw new Error("No se encontró la hoja oficial 'RECAUDOS  INGRESOS CETPRO MICAE' en " + path.basename(excelFile));
    }
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

    function parseExcelDate(val) {
        if (val === undefined || val === null || val === '' || val === 'N/A' || val === 'null') return 'N/A';
        if (typeof val === 'number') {
            const d = XLSX.SSF.parse_date_code(val);
            if (d) {
                const m = String(d.m).padStart(2, '0');
                const day = String(d.d).padStart(2, '0');
                return `${d.y}-${m}-${day}`;
            }
        }
        const s = String(val).trim();
        if (s.includes('//')) {
            const parts = s.split('//');
            const day = parts[0].split('/')[0].padStart(2, '0');
            const mon = (parts[0].split('/')[1] || '').padStart(2, '0');
            const yr = parts[1];
            return `${yr}-${mon}-${day}`;
        }
        if (s.includes('/')) {
            const parts = s.split('/');
            if (parts.length === 3 && parts[2].length === 4) {
                return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        return s || 'N/A';
    }

    function cleanStudentName(raw) {
        if (!raw) return '';
        let s = raw.trim();
        if (s === 'ANULADO' || s === 'NO EXISTE BOLETA' || s === 'SIN REGISTRO (EN BLANCO)') return s;
        if (s.includes('Hilasaca Colqueh.Yuly Noemi')) return 'Yuly Noemi Hilasaca Colquehuanca';
        if (s.includes('CABRERA L Naleli Lisbeth Cabrera L.')) return 'Nayeli Lisbeth Cabrera Larico';
        if (s.includes('Apaza,Nory Yoselin')) return 'Nory Yoselin Pomari Apaza';
        if (s.includes('Rios Quinto Vilca Chino')) return 'Rios Quinto Vilca Chino';
        if (s.includes('Jhon Lincol Laura Ojeda')) return 'Jhon Lincol Laura Ojeda';
        if (s.includes('Alan Ronald Hanasi Morales')) return 'Alan Ronald Hanasi Morales';
        if (s.includes('Juana Lidia Ponce Mamanchura')) return 'Juana Lidia Ponce Mamanchura';
        if (s.includes('Magda Chuahuara Cordova')) return 'Magda Chuahuara Cordova';

        if (s.includes(',')) {
            const parts = s.split(',');
            const ape = parts[0].trim();
            const nom = parts.slice(1).join(' ').trim();
            return `${nom} ${ape}`.replace(/\s+/g, ' ');
        }
        return s.replace(/\s+/g, ' ');
    }

    function mapProgramaToCarrera(prog) {
        if (!prog) return 'Sin Asignar (Pendiente)';
        const p = prog.toUpperCase().trim();
        if (p.includes('MOTOS')) return 'Mecánica de Motos';
        if (p.includes('COMPUTACION') || p.includes('INFORMATICA')) return 'Computación e Informática';
        if (p.includes('CORTE') || p.includes('ENSAMBL')) return 'Corte y Ensamblaje';
        if (p.includes('PELUQUERIA') || p.includes('BARBERIA')) return 'Peluquería y Barbería';
        if (p.includes('CARPINTERIA') || p.includes('METALICA')) return 'Carpintería Metálica';
        if (p.includes('AUTOMOTORIZ') || p.includes('AUTOMOTRIZ')) return 'Mecánica Automotriz';
        if (p.includes('ELECTRONICA') || p.includes('ELECTRICIDAD') || p.includes('ELECTRICOS')) return 'Electricidad y Electrónica';
        if (p.includes('CONVENIO')) return 'General';
        return 'Sin Asignar (Pendiente)';
    }

    function mapConcepto(prog, mod) {
        const p = (prog || '').toUpperCase();
        const m = (mod || '').toUpperCase();
        if (p.includes('CONVENIO')) return 'Convenio Interinstitucional';
        if (m.includes('CETIFICADO') || m.includes('CERTIFICADO')) return 'Certificado Modular';
        if (p.includes('TITULACION') || m.includes('TITULO')) return 'Titulación';
        if (m.includes('MODULO  II') || m.includes('MODULO II') || m.includes('MODULO 2')) return 'Módulo II';
        if (m.includes('MODULO  I-II') || m.includes('MODULO I-II') || m.includes('I Y') || m.includes('1 Y 2')) return 'Módulo I y Módulo 2';
        if (m.includes('MODULO') || m.includes('MOD')) return 'Módulo I';
        return 'Matrícula';
    }

    function assignDocente(carrera, turno, observ) {
        const o = (observ || '').toUpperCase();
        if (o.includes('CARMEN')) return 'Carmen Y. Vilca Puma';
        const t = (turno || '').toUpperCase();
        if (carrera === 'Mecánica de Motos') return 'Aníbal Bruno Maquera Gil';
        if (carrera === 'Peluquería y Barbería') {
            if (t.includes('NOCHE')) return 'Fidela Gutierrez Loza';
            if (t.includes('TARDE')) return 'María Azucena Ccolla Villanueva';
            return 'Alejandrina Ayna Cabrera';
        }
        if (carrera === 'Corte y Ensamblaje') {
            if (t.includes('NOCHE')) return 'Teófilo Larico Canahuire';
            if (t.includes('TARDE')) return 'René Prudencio Chura Mamani';
            return 'Liz Elvira Flores Llano';
        }
        if (carrera === 'Computación e Informática') return 'Magda Chura Coaquipa';
        if (carrera === 'Carpintería Metálica') return 'Cesáreo Julio Ccosi Quenaya';
        if (carrera === 'Mecánica Automotriz') return 'Edgar Velasquez Vilca';
        if (carrera === 'Electricidad y Electrónica') return 'Serafín Huanca Castro';
        return 'Eloy Valerio Paredes Feliciano';
    }

    function assignGrupo(carrera, turno) {
        if (!carrera || carrera === 'Anulado') return 'Anulado';
        if (carrera === 'General') return 'General';
        if (carrera === 'Mecánica de Motos') return 'Mecánica de Motos - Turno Mañana';
        if (carrera === 'Mecánica Automotriz') return 'Mecánica Automotriz - Turno Tarde';
        if (carrera === 'Electricidad y Electrónica') return 'Electricidad y Electrónica - Turno Tarde';
        if (carrera === 'Carpintería Metálica') return 'Carpintería Metálica - Turno Tarde';
        const t = (turno || '').toLowerCase();
        let tStr = 'Mañana';
        if (t.includes('tarde')) tStr = 'Tarde';
        else if (t.includes('noche')) tStr = 'Noche';
        else if (t.includes('virtual')) tStr = 'Virtual';
        else if (t.includes('sábado') || t.includes('sabado')) tStr = 'Sábado';
        return `${carrera} - Turno ${tStr}`;
    }

    const recs = [];
    for (let i = 4; i < rows.length; i++) {
        const r = rows[i];
        if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
        const num = parseInt(r[0], 10);
        if (isNaN(num)) continue;

        const nombreRaw = r[2] ? String(r[2]).trim() : '';
        if (!nombreRaw) continue; // Omitir talonarios futuros en blanco sin emitir

        const progRaw = r[3] ? String(r[3]).trim() : '';
        const montoRaw = r[4];
        const modRaw = r[5] ? String(r[5]).trim() : '';
        const turnoRaw = r[6] ? String(r[6]).trim() : '';
        const dniRaw = r[7] !== undefined && r[7] !== null ? String(r[7]).trim() : '';
        const celRaw = r[8] !== undefined && r[8] !== null ? String(r[8]).trim() : '';
        const obsRaw = r[9] ? String(r[9]).trim() : '';

        const isAnulado = nombreRaw.toUpperCase().includes('ANULADO') ||
                          progRaw.toUpperCase().includes('ANULADO') ||
                          modRaw.toUpperCase().includes('ANULADO') ||
                          ['ANULADO', 'NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(nombreRaw.toUpperCase());
        const cleanNom = isAnulado ? nombreRaw : cleanStudentName(nombreRaw);
        const carrera = isAnulado ? 'Anulado' : mapProgramaToCarrera(progRaw);
        const estado = isAnulado ? 'Anulado' : 'Pagado';
        const monto = isAnulado ? 0 : (parseFloat(montoRaw) || 0);
        const parsedF = parseExcelDate(r[1]);
        const fecha = (parsedF && parsedF !== 'N/A') ? parsedF : (recs.length > 0 ? recs[recs.length - 1].fecha : '2026-01-19');
        const concepto = isAnulado ? 'Anulado' : mapConcepto(progRaw, modRaw);
        const comprobante = String(num).padStart(7, '0');
        const encargado = isAnulado ? 'N/A' : assignDocente(carrera, turnoRaw, obsRaw);
        const grupo = isAnulado ? 'Anulado' : assignGrupo(carrera, turnoRaw);
        const rol = isAnulado ? 'Anulado' : (nombreRaw.toUpperCase().includes('POLITECNICO') ? 'Institución' : 'Estudiante');

        recs.push({
            num,
            comprobante,
            fecha,
            nombre: cleanNom,
            carrera,
            concepto,
            monto,
            turno: turnoRaw,
            dni: dniRaw,
            cel: celRaw,
            obs: obsRaw,
            encargado,
            grupo,
            isAnulado,
            estado,
            rol,
            modRaw
        });
    }

    // Completar fechas faltantes ('N/A' o vacías) interpolando el punto medio entre la fecha anterior y siguiente
    for (let idx = 0; idx < recs.length; idx++) {
        if (!recs[idx].fecha || recs[idx].fecha === 'N/A' || !/^\d{4}-\d{2}-\d{2}$/.test(recs[idx].fecha)) {
            let prevF = null;
            for (let p = idx - 1; p >= 0; p--) {
                if (recs[p].fecha && /^\d{4}-\d{2}-\d{2}$/.test(recs[p].fecha)) { prevF = recs[p].fecha; break; }
            }
            let nextF = null;
            for (let n = idx + 1; n < recs.length; n++) {
                if (recs[n].fecha && /^\d{4}-\d{2}-\d{2}$/.test(recs[n].fecha)) { nextF = recs[n].fecha; break; }
            }
            if (prevF && nextF) {
                const t1 = new Date(prevF + 'T12:00:00Z').getTime();
                const t2 = new Date(nextF + 'T12:00:00Z').getTime();
                const mid = new Date(Math.round((t1 + t2) / 2));
                recs[idx].fecha = mid.toISOString().slice(0, 10);
            } else {
                recs[idx].fecha = prevF || nextF || '2026-01-01';
            }
        }
    }

    const updateMov = db.prepare(`
        UPDATE movimientos SET
            fecha = ?, nombre = ?, carrera = ?, concepto = ?, monto = ?,
            monto_total = ?, monto_abonado = ?, metodo_pago = 'Efectivo',
            notas = ?, grupo = ?, encargado = ?, dni = ?, turno = ?, anio = 2026,
            estado = ?, rol = ?
        WHERE comprobante = ?
    `);

    const insertMov = db.prepare(`
        INSERT INTO movimientos (
            fecha, tipo, estado, rol, nombre, carrera, concepto, monto,
            monto_total, monto_abonado, metodo_pago, comprobante, notas,
            created_at, grupo, encargado, dni, turno, anio
        ) VALUES (
            ?, 'Ingreso', ?, ?, ?, ?, ?, ?,
            ?, ?, 'Efectivo', ?, ?,
            datetime('now', 'localtime'), ?, ?, ?, ?, 2026
        )
    `);

    const comprobantesInExcel = new Set(recs.map(r => r.comprobante));

    for (const r of recs) {
        const exists = db.prepare('SELECT id FROM movimientos WHERE comprobante = ?').get(r.comprobante);
        const notas = r.isAnulado ? 'Anulado' : (r.obs ? (r.concepto ? `${r.concepto} - ${r.obs}` : r.obs) : r.concepto);
        if (exists) {
            updateMov.run(
                r.fecha, r.nombre, r.carrera, r.concepto, r.monto,
                r.monto, r.monto, notas, r.grupo, r.encargado, r.dni, r.turno,
                r.estado, r.rol,
                r.comprobante
            );
        } else {
            insertMov.run(
                r.fecha, r.estado, r.rol, r.nombre, r.carrera, r.concepto, r.monto,
                r.monto, r.monto, r.comprobante, notas,
                r.grupo, r.encargado, r.dni, r.turno
            );
        }
    }

    // Depurar cualquier movimiento que no esté presente en el Excel oficial
    const allDbMovs = db.prepare('SELECT id, comprobante FROM movimientos').all();
    let cleanedMovs = 0;
    for (const m of allDbMovs) {
        if (!comprobantesInExcel.has(m.comprobante)) {
            db.prepare('DELETE FROM movimientos WHERE id = ?').run(m.id);
            cleanedMovs++;
        }
    }

    // Sincronizar padrón oficial de estudiantes directamente desde la base real del Excel
    // Cada registro de estudiante del Excel se refleja directamente como tal
    const estValidos = recs.filter(r => !r.isAnulado && r.rol === 'Estudiante');
    db.prepare('DELETE FROM estudiantes').run();
    const insertEst = db.prepare(`
        INSERT INTO estudiantes (
            codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas
        ) VALUES (?, ?, ?, 'Ciclo I', '', ?, 'Activo', ?, ?, ?, ?)
    `);

    for (const st of estValidos) {
        const codEst = `EST-${String(st.num).padStart(6, '0')}`;
        const notaEst = st.modRaw || st.obs || st.concepto;
        insertEst.run(
            codEst,
            st.nombre,
            st.carrera,
            st.cel,
            st.grupo,
            st.dni,
            st.turno,
            notaEst
        );
    }

    // Actualizar Año 2026
    const totalRecaudado = recs.reduce((a, b) => a + b.monto, 0);
    const estCount = db.prepare('SELECT COUNT(*) as c FROM estudiantes').get().c;
    db.prepare(`
        UPDATE anios_lectivos SET
            estado = 'ACTIVO',
            saldo_inicial = 0.0,
            saldo_final = ?,
            total_ingresos = ?,
            total_egresos = 0.0,
            total_movimientos = ?,
            total_estudiantes = ?
        WHERE anio = 2026
    `).run(totalRecaudado, totalRecaudado, recs.length, estCount);

    guardarLibroExcelEnDisco();

    return {
        success: true,
        archivoFuente: path.basename(excelFile),
        comprobantes: recs.length,
        totalRecaudado,
        movimientosDepurados: cleanedMovs,
        estudiantes: estCount,
        message: `Sincronización exitosa con la base real del Excel: ${recs.length} comprobantes verificados (S/. ${totalRecaudado.toFixed(2)}).`
    };
}

// Inicializar Excel en disco al arrancar
guardarLibroExcelEnDisco();

// =====================================================================
// FUNCIONES DE ARQUITECTURA MULTIANUAL Y CIERRE DE AÑO ESCOLAR / FISCAL
// =====================================================================
function ejecutarCierreAnual(anio, notas = '') {
    const anioNum = parseInt(anio, 10);
    if (isNaN(anioNum) || anioNum < 2020) {
        throw new Error('Año inválido para cierre anual: ' + anio);
    }
    const ahora = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timestamp = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}_${pad(ahora.getHours())}-${pad(ahora.getMinutes())}-${pad(ahora.getSeconds())}`;
    const cfg = obtenerConfiguracion();

    // 1. Estadísticas financieras y académicas del año a cerrar
    const stats = db.prepare(`
        SELECT 
            COALESCE(SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as total_ingresos,
            COALESCE(SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as total_egresos,
            COUNT(*) as total_movimientos
        FROM movimientos WHERE anio = ? OR substr(fecha, 1, 4) = ?
    `).get(anioNum, String(anioNum));

    const totalIng = stats ? (stats.total_ingresos || 0) : 0;
    const totalEgr = stats ? (stats.total_egresos || 0) : 0;
    const saldoFinal = totalIng - totalEgr;
    const totalMovs = stats ? (stats.total_movimientos || 0) : 0;

    const estRow = db.prepare(`
        SELECT COUNT(DISTINCT nombre) as c FROM movimientos 
        WHERE (anio = ? OR substr(fecha, 1, 4) = ?) AND rol = 'Estudiante'
    `).get(anioNum, String(anioNum));
    const estCount = (estRow && estRow.c > 0) ? estRow.c : db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;

    // Desglose por especialidad / carrera en el año
    const carrerasStats = db.prepare(`
        SELECT carrera, COUNT(*) as cantidad, COALESCE(SUM(monto), 0) as total_recaudado
        FROM movimientos 
        WHERE (anio = ? OR substr(fecha, 1, 4) = ?) AND tipo = 'Ingreso' AND estado = 'Pagado'
        GROUP BY carrera
        ORDER BY total_recaudado DESC
    `).all(anioNum, String(anioNum));

    // Desglose mensual
    const mesesStats = db.prepare(`
        SELECT substr(fecha, 6, 2) as mes, 
               COALESCE(SUM(CASE WHEN tipo='Ingreso' THEN monto ELSE 0 END), 0) as ingresos,
               COALESCE(SUM(CASE WHEN tipo='Egreso' THEN monto ELSE 0 END), 0) as egresos
        FROM movimientos
        WHERE (anio = ? OR substr(fecha, 1, 4) = ?) AND estado = 'Pagado'
        GROUP BY mes
        ORDER BY mes ASC
    `).all(anioNum, String(anioNum));

    // 2. Asegurar directorio de cierres anuales
    if (!fs.existsSync(CIERRES_ANUALES_DIR)) fs.mkdirSync(CIERRES_ANUALES_DIR, { recursive: true });

    // 3. Crear snapshot inalterable de Base de Datos para el Cierre
    const dbCierreName = `${IS_DEMO ? 'caja_demo' : 'caja_institucional'}_${anioNum}_CIERRE_OFICIAL.db`;
    const dbCierrePath = path.join(CIERRES_ANUALES_DIR, dbCierreName);
    fs.copyFileSync(DB_PATH, dbCierrePath);
    const dbHash = calcSHA256(dbCierrePath);
    fs.writeFileSync(`${dbCierrePath}.sha256`, `${dbHash} *${dbCierreName}\nFecha: ${ahora.toISOString()}\nSeguridad: SHA-256 Verificado`);

    // 4. Crear snapshot de Excel Oficial para el Cierre
    const excelCierreName = `${IS_DEMO ? 'CEPRO_Control_DEMO' : 'CEPRO_Control_MICAELA_BASTIDAS'}_${anioNum}_CIERRE_OFICIAL.xlsx`;
    const excelCierrePath = path.join(CIERRES_ANUALES_DIR, excelCierreName);
    const wb = generarLibroExcelActualizado(anioNum);
    if (wb && XLSX) {
        XLSX.writeFile(wb, excelCierrePath);
        if (wb._dynamicTablesMeta) {
            aplicarTablasYEstilosDinamicosExcel(excelCierrePath, wb._dynamicTablesMeta);
        }
    } else {
        const currentExcel = EXCEL_PATH;
        if (fs.existsSync(currentExcel)) fs.copyFileSync(currentExcel, excelCierrePath);
    }
    const excelHash = fs.existsSync(excelCierrePath) ? calcSHA256(excelCierrePath) : null;

    // 5. Generar Reporte de Auditoría y Certificación en JSON
    const auditoriaObj = {
        institucion: cfg.nombre_institucion || 'CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA',
        ruc: cfg.ruc || '20485938210',
        direccion: cfg.direccion || '',
        ejercicio_anio: anioNum,
        estado: 'CERRADO',
        fecha_cierre: ahora.toISOString(),
        fecha_cierre_legible: ahora.toLocaleString('es-PE'),
        resumen_financiero: {
            moneda: 'PEN (S/.)',
            total_ingresos: totalIng,
            total_egresos: totalEgr,
            saldo_final_disponible: saldoFinal,
            total_movimientos: totalMovs,
            total_estudiantes_participantes: estCount
        },
        recaudacion_por_especialidad: carrerasStats,
        recaudacion_mensual: mesesStats,
        archivos_certificados: {
            base_datos: { archivo: dbCierreName, sha256: dbHash },
            excel_oficial: { archivo: excelCierreName, sha256: excelHash }
        },
        observaciones: notas || `Cierre formal del año lectivo y fiscal ${anioNum}.`
    };

    const auditFileName = `auditoria_cierre_${anioNum}.json`;
    const auditFilePath = path.join(CIERRES_ANUALES_DIR, auditFileName);
    fs.writeFileSync(auditFilePath, JSON.stringify(auditoriaObj, null, 2), 'utf-8');

    // 6. Empaquetar todo en un ZIP certificado
    const zipName = `CIERRE_ANUAL_${anioNum}_${timestamp}.zip`;
    const zipPath = path.join(CIERRES_ANUALES_DIR, zipName);
    if (AdmZip) {
        const zip = new AdmZip();
        zip.addLocalFile(dbCierrePath);
        if (fs.existsSync(excelCierrePath)) zip.addLocalFile(excelCierrePath);
        zip.addLocalFile(auditFilePath);
        
        const certText = `========================================================================\n` +
            `CERTIFICADO OFICIAL DE CIERRE ANUAL - ${cfg.nombre_institucion}\n` +
            `========================================================================\n` +
            `Ejercicio Lectivo y Fiscal: ${anioNum}\n` +
            `Fecha de Cierre: ${ahora.toLocaleString('es-PE')}\n` +
            `Total Ingresos Recaudados: S/. ${totalIng.toFixed(2)}\n` +
            `Total Egresos / Gastos: S/. ${totalEgr.toFixed(2)}\n` +
            `Saldo Final en Caja: S/. ${saldoFinal.toFixed(2)}\n` +
            `Comprobantes Procesados: ${totalMovs}\n` +
            `Alumnos Atendidos: ${estCount}\n` +
            `Integridad Criptográfica BD (SHA-256): ${dbHash}\n` +
            `Integridad Criptográfica Excel (SHA-256): ${excelHash || 'N/A'}\n` +
            `========================================================================\n` +
            `Este archivo constituye un respaldo institucional inalterable y permanente.\n`;
        zip.addFile('CERTIFICADO_LEGAL_CIERRE.txt', Buffer.from(certText, 'utf-8'));
        zip.writeZip(zipPath);
        const zipHash = calcSHA256(zipPath);
        fs.writeFileSync(`${zipPath}.sha256`, `${zipHash} *${zipName}\nFecha: ${ahora.toISOString()}\nSeguridad: SHA-256 Verificado`);
    }

    // 7. Actualizar o insertar en tabla anios_lectivos
    db.prepare(`
        INSERT INTO anios_lectivos (anio, estado, fecha_cierre, saldo_final, total_ingresos, total_egresos, total_estudiantes, total_movimientos, backup_archivo, notas)
        VALUES (?, 'CERRADO', ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(anio) DO UPDATE SET
            estado = 'CERRADO',
            fecha_cierre = excluded.fecha_cierre,
            saldo_final = excluded.saldo_final,
            total_ingresos = excluded.total_ingresos,
            total_egresos = excluded.total_egresos,
            total_estudiantes = excluded.total_estudiantes,
            total_movimientos = excluded.total_movimientos,
            backup_archivo = excluded.backup_archivo,
            notas = excluded.notas
    `).run(
        anioNum,
        ahora.toISOString().split('T')[0],
        saldoFinal,
        totalIng,
        totalEgr,
        estCount,
        totalMovs,
        zipName,
        notas || `Cierre oficial del año ${anioNum}`
    );

    // 8. Respaldo general del sistema
    generarRespaldoCompleto('Cierre_Anio_' + anioNum);

    return {
        success: true,
        anio: anioNum,
        saldo_final: saldoFinal,
        total_ingresos: totalIng,
        total_egresos: totalEgr,
        total_movimientos: totalMovs,
        total_estudiantes: estCount,
        archivo_zip: zipName,
        archivo_db: dbCierreName,
        archivo_excel: excelCierreName,
        sha256_zip: fs.existsSync(zipPath) ? calcSHA256(zipPath) : null,
        sha256_db: dbHash,
        sha256_excel: excelHash,
        auditoria: auditoriaObj,
        mensaje: `Cierre anual ${anioNum} completado exitosamente con respaldo maestro sellado.`
    };
}

function ejecutarAperturaAnio(nuevoAnio, opciones = {}) {
    const anioNum = parseInt(nuevoAnio, 10);
    if (isNaN(anioNum) || anioNum < 2020 || anioNum > 2100) {
        throw new Error('Año inválido para apertura lectiva: ' + nuevoAnio);
    }
    const ahora = new Date();
    const hoyStr = ahora.toISOString().split('T')[0];
    const anioAnterior = anioNum - 1;

    let saldoATransferir = 0;
    if (opciones.transferir_saldo) {
        const rowAnt = db.prepare(`
            SELECT 
                COALESCE(SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) -
                COALESCE(SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as saldo
            FROM movimientos WHERE anio = ? OR substr(fecha, 1, 4) = ?
        `).get(anioAnterior, String(anioAnterior));
        saldoATransferir = (rowAnt && rowAnt.saldo > 0) ? rowAnt.saldo : 0;
    }

    const inicioRaw = String(opciones.correlativo_inicio || '000001').replace(/\D/g, '') || '1';
    const correlativoInicio = inicioRaw.padStart(6, '0');

    // Registrar o actualizar año en anios_lectivos
    db.prepare(`
        INSERT INTO anios_lectivos (anio, estado, fecha_apertura, saldo_inicial, saldo_final, total_ingresos, total_egresos, total_estudiantes, total_movimientos, correlativo_inicio, notas)
        VALUES (?, 'ACTIVO', ?, ?, ?, ?, 0, 0, 0, ?, ?)
        ON CONFLICT(anio) DO UPDATE SET
            estado = 'ACTIVO',
            fecha_apertura = excluded.fecha_apertura,
            saldo_inicial = excluded.saldo_inicial,
            correlativo_inicio = excluded.correlativo_inicio,
            notas = excluded.notas
    `).run(
        anioNum,
        hoyStr,
        saldoATransferir,
        saldoATransferir,
        saldoATransferir,
        correlativoInicio,
        opciones.notas || `Apertura del Año Lectivo y Fiscal ${anioNum}`
    );

    // Actualizar configuración institucional para reflejar año activo y su correlativo inicial
    db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', ?)").run(String(anioNum));
    db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', ?)").run(correlativoInicio);

    // Si se transfiere saldo, registrar movimiento inicial de apertura en caja
    let movAperturaId = null;
    if (opciones.transferir_saldo && saldoATransferir > 0) {
        const existAper = db.prepare("SELECT id FROM movimientos WHERE anio = ? AND concepto LIKE 'Saldo inicial transferido%'").get(anioNum);
        if (!existAper) {
            const fechaApertura = `${anioNum}-01-02`;
            const compApertura = `APER-${anioNum}-0001`;
            const infoMov = db.prepare(`
                INSERT INTO movimientos (fecha, tipo, estado, rol, nombre, carrera, grupo, encargado, concepto, monto, monto_total, monto_abonado, metodo_pago, comprobante, notas, anio)
                VALUES (?, 'Ingreso', 'Pagado', 'Institución', 'CETPRO SAN MIGUEL · MICAELA BASTIDAS', 'General', 'General', 'Dirección General y Tesorería', ?, ?, ?, ?, 'Efectivo', ?, ?, ?)
            `).run(
                fechaApertura,
                `Saldo inicial transferido del ejercicio anterior (${anioAnterior})`,
                saldoATransferir,
                saldoATransferir,
                saldoATransferir,
                compApertura,
                `Balance de cierre ${anioAnterior} transferido a la apertura ${anioNum}`,
                anioNum
            );
            movAperturaId = infoMov.lastInsertRowid;
        }
    }

    try {
        generarRespaldoCompleto('Apertura_Anio_' + anioNum);
    } catch (bkpErr) {
        console.warn('Advertencia generando respaldo en apertura de año:', bkpErr.message);
    }

    return {
        success: true,
        anio: anioNum,
        saldo_inicial: saldoATransferir,
        movimiento_apertura_id: movAperturaId,
        mensaje: `Año lectivo ${anioNum} aperturado exitosamente como año activo de operación.`
    };
}

// Servidor HTTP

// =====================================================================
// GENERADOR DE RECIBO OFICIAL EN EXCEL (.xlsx) CON EL FORMATO DEL SISTEMA
// =====================================================================
function generarReciboExcelOficial(m) {
    const wb = XLSX.utils.book_new();

    const diaStr = (m.fecha || '').split('-')[2] || '08';
    const mesStr = (m.fecha || '').split('-')[1] || '05';
    const anoStr = ((m.fecha || '').split('-')[0] || '2026').slice(-2);
    const fechaCompleta = `${diaStr}/${mesStr}/20${anoStr}`;

    const data = [
        ['MINISTERIO DE EDUCACIÓN', '', '', '', '', '', '', 'N° ' + (m.comprobante || '0000716')],
        ['UNIDAD DE GESTIÓN EDUCATIVA LOCAL SAN ROMÁN', '', '', '', '', '', '', ''],
        ['INSTITUCIÓN EDUCATIVA CETPRO MICAELA BASTIDAS', '', '', '', '', '', '', ''],
        ['JULIACA - PUNO', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['INGRESOS DE RECURSOS PROPIOS', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['Señor (a):', m.nombre || 'Ruth Mamani Hancco', '', '', '', 'DNI:', m.dni || '', ''],
        ['Especialidad:', (m.carrera || 'Corte Ensamblaje') + (m.turno ? ' - ' + m.turno.toUpperCase() : ''), '', '', '', 'Celular:', m.telefono || '', ''],
        ['', '', '', '', '', '', '', ''],
        ['CONCEPTO OFICIAL DE PAGO', '', '', '', '', 'IMPORTE (S/.)', '', ''],
        ['1.- Aporte por Mantenimiento [X]', '', '', '', '', Number(m.monto || 150).toFixed(2), '', ''],
        ['2.- Expedición de constancia de estudio [ ]', '', '', '', '', '', '', ''],
        ['3.- FUT [ ]', '', '', '', '', '', '', ''],
        ['4.- Otros: ' + (m.concepto || 'Módulo I'), '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['SON: ' + (m.monto_letras || 'CIENTO CINCUENTA Y 00/100 SOLES'), '', '', '', '', 'TOTAL: S/.', Number(m.monto || 150).toFixed(2), ''],
        ['', '', '', '', '', '', '', ''],
        ['FECHA DE EMISIÓN: Juliaca, ' + fechaCompleta, '', '', '', '', '', '', ''],
        ['DÍA: ' + diaStr, 'MES: ' + mesStr, 'AÑO: 20' + anoStr, '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['____________________________________', '', '', '', '____________________________________', '', '', ''],
        ['Sello y Firma del Tesorero', '', '', '', 'Sello y Firma del Recaudador', '', '', '']
    ];

    const ws = XLSX.utils.aoa_to_sheet(data);

    ws['!cols'] = [
        { wch: 20 },
        { wch: 18 },
        { wch: 14 },
        { wch: 14 },
        { wch: 18 },
        { wch: 16 },
        { wch: 16 },
        { wch: 16 }
    ];

    ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: 6 } },
        { s: { r: 3, c: 0 }, e: { r: 3, c: 6 } },
        { s: { r: 5, c: 0 }, e: { r: 5, c: 7 } },
        { s: { r: 7, c: 1 }, e: { r: 7, c: 4 } },
        { s: { r: 7, c: 6 }, e: { r: 7, c: 7 } },
        { s: { r: 8, c: 1 }, e: { r: 8, c: 4 } },
        { s: { r: 8, c: 6 }, e: { r: 8, c: 7 } },
        { s: { r: 10, c: 0 }, e: { r: 10, c: 4 } },
        { s: { r: 10, c: 5 }, e: { r: 10, c: 7 } },
        { s: { r: 11, c: 0 }, e: { r: 11, c: 4 } },
        { s: { r: 12, c: 0 }, e: { r: 12, c: 4 } },
        { s: { r: 13, c: 0 }, e: { r: 13, c: 4 } },
        { s: { r: 14, c: 0 }, e: { r: 14, c: 4 } },
        { s: { r: 16, c: 0 }, e: { r: 16, c: 4 } },
        { s: { r: 18, c: 0 }, e: { r: 18, c: 7 } },
        { s: { r: 21, c: 0 }, e: { r: 21, c: 3 } },
        { s: { r: 21, c: 4 }, e: { r: 21, c: 7 } },
        { s: { r: 22, c: 0 }, e: { r: 22, c: 3 } },
        { s: { r: 22, c: 4 }, e: { r: 22, c: 7 } }
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'RECIBO_OFICIAL');
    return wb;
}

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);
    const method = req.method;

    if (method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        });
        res.end();
        return;
    }

    try {
        // -------------------------------------------------------------
        // 1. SERVIR ARCHIVOS ESTÁTICOS (/public/img/...) CON BLINDAJE PATH TRAVERSAL
        // -------------------------------------------------------------
        if (pathname.startsWith('/public/')) {
            const publicDir = path.normalize(path.join(ROOT_DIR, 'public'));
            const resolvedPath = path.normalize(path.join(ROOT_DIR, pathname));

            // Protección estricta: asegurar que la ruta resuelta permanezca dentro del directorio /public/
            if (!resolvedPath.startsWith(publicDir)) {
                res.writeHead(403, { 
                    'Content-Type': 'text/plain; charset=utf-8',
                    'X-Content-Type-Options': 'nosniff',
                    'X-Frame-Options': 'SAMEORIGIN'
                });
                res.end('Acceso denegado: Intento de Path Traversal bloqueado.');
                return;
            }

            let filePath = resolvedPath;
            if (!fs.existsSync(filePath)) {
                const embeddedPublicDir = path.normalize(path.join(__dirname, 'public'));
                const altPath = path.normalize(path.join(__dirname, pathname));
                if (altPath.startsWith(embeddedPublicDir) && fs.existsSync(altPath)) {
                    filePath = altPath;
                }
            }

            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                const ext = path.extname(filePath).toLowerCase();
                const mimeTypes = {
                    '.jpg': 'image/jpeg',
                    '.jpeg': 'image/jpeg',
                    '.png': 'image/png',
                    '.svg': 'image/svg+xml',
                    '.css': 'text/css',
                    '.js': 'application/javascript',
                    '.ico': 'image/x-icon'
                };
                res.writeHead(200, { 
                    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
                    'X-Content-Type-Options': 'nosniff',
                    'X-Frame-Options': 'SAMEORIGIN',
                    'Cache-Control': 'public, max-age=86400'
                });
                fs.createReadStream(filePath).pipe(res);
                return;
            } else {
                res.writeHead(404, { 
                    'Content-Type': 'text/plain; charset=utf-8',
                    'X-Content-Type-Options': 'nosniff',
                    'X-Frame-Options': 'SAMEORIGIN'
                });
                res.end('Archivo no encontrado');
                return;
            }
        }

        // -------------------------------------------------------------
        // 2. RUTA PRINCIPAL: SERVIR LA INTERFAZ WEB HTML
        // -------------------------------------------------------------
        if (pathname === '/' && method === 'GET') {
            const htmlData = obtenerHtmlOptimizado();
            if (htmlData) {
                const acceptEncoding = (req.headers['accept-encoding'] || '').toLowerCase();
                if (acceptEncoding.includes('gzip')) {
                    res.writeHead(200, {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Content-Encoding': 'gzip',
                        'Vary': 'Accept-Encoding',
                        'Cache-Control': 'no-cache',
                        'X-Content-Type-Options': 'nosniff',
                        'X-Frame-Options': 'SAMEORIGIN'
                    });
                    res.end(htmlData.gzip);
                } else {
                    res.writeHead(200, {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Vary': 'Accept-Encoding',
                        'Cache-Control': 'no-cache',
                        'X-Content-Type-Options': 'nosniff',
                        'X-Frame-Options': 'SAMEORIGIN'
                    });
                    res.end(htmlData.raw);
                }
            } else {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Archivo index.html no encontrado.');
            }
            return;
        }

        // -------------------------------------------------------------
        // 3. API: SISTEMA DE RESPALDOS (BACKUPS) - CREAR, LISTAR, ELIMINAR, DESCARGAR
        // -------------------------------------------------------------
        // Listar respaldos existentes
        if (pathname === '/api/backups' && method === 'GET') {
            const files = fs.readdirSync(BACKUPS_DIR);
            const backups = [];

            for (const file of files) {
                if (file.endsWith('.sha256')) continue;
                const ext = path.extname(file).toLowerCase();
                if (ext !== '.db') continue;
                const filePath = path.join(BACKUPS_DIR, file);
                const stat = fs.statSync(filePath);
                if (stat.isFile()) {
                    const ext = path.extname(file).toLowerCase();
                    const sizeKB = Math.round((stat.size / 1024) * 10) / 10;
                    const shaPath = `${filePath}.sha256`;
                    let hash = null;
                    if (fs.existsSync(shaPath)) {
                        hash = fs.readFileSync(shaPath, 'utf-8').split(' ')[0].trim();
                    } else {
                        hash = calcSHA256(filePath);
                        if (hash) fs.writeFileSync(shaPath, `${hash} *${file}\nSeguridad: SHA-256 Verificado`);
                    }

                    backups.push({
                        nombre: file,
                        tipo: ext === '.db' ? 'Base de Datos (SQLite)' : (ext === '.csv' ? 'Hoja de Cálculo (Excel CSV)' : 'Archivo'),
                        extension: ext,
                        tamano: sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(2)} MB` : `${sizeKB} KB`,
                        bytes: stat.size,
                        sha256: hash,
                        seguridad: 'Criptográficamente Protegido (SHA-256)',
                        fecha_creacion: stat.birthtime.toLocaleString('es-PE'),
                        mtime: stat.mtimeMs
                    });
                }
            }

            // Ordenar los respaldos más recientes primero
            backups.sort((a, b) => b.mtime - a.mtime);
            sendJSON(res, backups);
            return;
        }

        // Crear respaldo manual
        if (pathname === '/api/backups/crear' && method === 'POST') {
            const data = await parseBody(req);
            const motivo = (data.motivo || 'Manual').replace(/[^a-zA-Z0-9_-]/g, '_');
            const result = generarRespaldoCompleto(motivo);
            sendJSON(res, {
                success: true,
                message: `Copia de seguridad del sistema (${result.dbFile}) creada exitosamente y libro Excel llenado en disco.`, 
                archivo: result.dbFile,
                sha256: result.sha256_db,
                archivos: [result.dbFile, result.csvFile]
            });
            return;
        }

        // Verificar integridad criptográfica de un respaldo
        if (pathname.startsWith('/api/backups/verificar/') && method === 'GET') {
            const fileName = path.basename(pathname.replace('/api/backups/verificar/', ''));
            const filePath = path.join(BACKUPS_DIR, fileName);

            if (!fs.existsSync(filePath)) {
                sendJSON(res, { error: "El archivo de respaldo no existe." }, 404);
                return;
            }

            const currentHash = calcSHA256(filePath);
            const shaFile = `${filePath}.sha256`;
            let storedHash = null;
            if (fs.existsSync(shaFile)) {
                const content = fs.readFileSync(shaFile, 'utf-8');
                storedHash = content.split(' ')[0].trim();
            }

            let sqliteOk = true;
            let recordCounts = {};
            if (fileName.endsWith('.db')) {
                try {
                    const testDb = new DatabaseSync(filePath);
                    const check = testDb.prepare("PRAGMA integrity_check").get();
                    sqliteOk = (check.integrity_check === 'ok');
                    recordCounts = {
                        movimientos: testDb.prepare("SELECT COUNT(*) as c FROM movimientos").get().c,
                        estudiantes: testDb.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c,
                        docentes: testDb.prepare("SELECT COUNT(*) as c FROM docentes").get().c,
                        grupos: testDb.prepare("SELECT COUNT(*) as c FROM grupos").get().c
                    };
                    testDb.close();
                } catch (e) {
                    sqliteOk = false;
                }
            }

            const match = storedHash ? (storedHash === currentHash) : true;
            sendJSON(res, {
                valido: sqliteOk && match,
                estado: sqliteOk && match ? "INTEGRO_Y_SEGURO" : "POSIBLE_CORRUPCION",
                archivo: fileName,
                sha256: currentHash,
                sha256_almacenado: storedHash,
                integridad_sqlite: sqliteOk ? "Correcta (PRAGMA integrity_check = ok)" : "Fallo",
                registros: recordCounts,
                fecha_verificacion: new Date().toLocaleString('es-PE')
            });
            return;
        }

        // Descargar un respaldo específico
        if (pathname.startsWith('/api/backups/descargar/') && method === 'GET') {
            const fileName = path.basename(pathname.replace('/api/backups/descargar/', ''));
            const filePath = path.join(BACKUPS_DIR, fileName);

            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                res.writeHead(200, {
                    'Content-Type': fileName.endsWith('.csv') ? 'text/csv; charset=utf-8' : 'application/octet-stream',
                    'Content-Disposition': `attachment; filename="${fileName}"`
                });
                fs.createReadStream(filePath).pipe(res);
                return;
            } else {
                sendJSON(res, { error: "El archivo de respaldo solicitado no existe." }, 404);
                return;
            }
        }

        // Eliminar un respaldo cuando el usuario ya no lo necesite (Validación estricta de seguridad)
        if (pathname.startsWith('/api/backups/') && method === 'DELETE') {
            const rawParam = pathname.replace('/api/backups/', '');
            const fileName = path.basename(rawParam);
            const allowedExts = ['.db', '.xlsx', '.csv'];
            const fileExt = path.extname(fileName).toLowerCase();
            const filePath = path.normalize(path.join(BACKUPS_DIR, fileName));

            if (!allowedExts.includes(fileExt) || !filePath.startsWith(path.normalize(BACKUPS_DIR))) {
                sendJSON(res, { error: "Parámetro de archivo no válido o restringido." }, 400);
                return;
            }

            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                fs.unlinkSync(filePath);
                if (fs.existsSync(`${filePath}.sha256`)) fs.unlinkSync(`${filePath}.sha256`);
                sendJSON(res, { success: true, message: `El respaldo "${fileName}" ha sido eliminado exitosamente.` });
                return;
            } else {
                sendJSON(res, { error: "El archivo de respaldo no fue encontrado para eliminar." }, 404);
                return;
            }
        }

        // -------------------------------------------------------------
        // ENDPOINTS DE RESPALDO UNIFICADO (2 VERSIONES + REESTABLECER)
        // -------------------------------------------------------------
        // 1. Descargar Versión 1: Base de Datos (.db) para guardar y reestablecer
        if (pathname === '/api/backups/descargar-version/db' && method === 'GET') {
            if (fs.existsSync(DB_PATH)) {
                const stat = fs.statSync(DB_PATH);
                res.writeHead(200, {
                    'Content-Type': 'application/octet-stream',
                    'Content-Length': stat.size,
                    'Content-Disposition': 'attachment; filename="Respaldo_CETPRO_SanMiguel_BD.db"'
                });
                fs.createReadStream(DB_PATH).pipe(res);
                return;
            } else {
                sendJSON(res, { error: "Base de datos no encontrada" }, 404);
                return;
            }
        }

        // 2. Descargar Versión 2: Libro Excel (.xlsx) oficial actualizado
        if (pathname === '/api/backups/descargar-version/excel' && method === 'GET') {
            const wb = generarLibroExcelActualizado();
            if (wb && XLSX) {
                const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
                res.writeHead(200, {
                    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'Content-Length': buf.length,
                    'Content-Disposition': 'attachment; filename="Respaldo_CETPRO_SanMiguel_Excel.xlsx"'
                });
                res.end(buf);
                return;
            } else {
                sendJSON(res, { error: "No se pudo generar el archivo Excel de respaldo." }, 500);
                return;
            }
        }

        // 3. Descargar Paquete 2 en 1 (.zip) con ambas versiones
        if (pathname === '/api/backups/descargar-version/zip' && method === 'GET') {
            try {
                if (!AdmZip) AdmZip = require('adm-zip');
                const zip = new AdmZip();
                
                if (fs.existsSync(DB_PATH)) {
                    zip.addLocalFile(DB_PATH, '', 'Respaldo_CETPRO_SanMiguel_BD.db');
                }

                const wb = generarLibroExcelActualizado();
                if (wb && XLSX) {
                    const excelBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
                    zip.addFile('Respaldo_CETPRO_SanMiguel_Excel.xlsx', excelBuf);
                }

                const txtInfo = `CETPRO SAN MIGUEL - MICAELA BASTIDAS PUYUCAMA
COPIA DE SEGURIDAD OFICIAL DEL SISTEMA
Generado: ${new Date().toLocaleString('es-PE')}

CONTENIDO DEL PAQUETE (2 VERSIONES):
1. Respaldo_CETPRO_SanMiguel_BD.db
   -> Archivo maestro de Base de Datos SQLite.
   -> Utilice este archivo para REESTABLECER todo el sistema en caso de cualquier contingencia.
   
2. Respaldo_CETPRO_SanMiguel_Excel.xlsx
   -> Libro de Calculo Oficial con las 12 hojas institucionales para Microsoft Excel.

INSTRUCCIONES DE RESTABLECIMIENTO:
1. Ingrese al sistema Educaja Pro (http://127.0.0.1:5000).
2. Vaya a la seccion BACKUP BD en la barra lateral izquierda.
3. En la seccion "Reestablecer Sistema", seleccione el archivo Respaldo_CETPRO_SanMiguel_BD.db (o este .zip).
4. Haga clic en "Reestablecer Sistema Ahora".`;
                zip.addFile('INSTRUCCIONES_DE_RESPALDO.txt', Buffer.from(txtInfo, 'utf8'));

                const zipBuf = zip.toBuffer();
                res.writeHead(200, {
                    'Content-Type': 'application/zip',
                    'Content-Length': zipBuf.length,
                    'Content-Disposition': 'attachment; filename="Respaldo_CETPRO_SanMiguel_Completo.zip"'
                });
                res.end(zipBuf);
                return;
            } catch (zipErr) {
                console.error("Error generando paquete zip:", zipErr);
                sendJSON(res, { error: "Error al empaquetar respaldo zip: " + zipErr.message }, 500);
                return;
            }
        }

        // 4. Estado y métricas del respaldo oficial en tiempo real
        if (pathname === '/api/backups/estado-actual' && method === 'GET') {
            try {
                const dbStat = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH) : null;
                const dbSizeKB = dbStat ? Math.round((dbStat.size / 1024) * 10) / 10 : 0;
                const dbSha = dbStat ? calcSHA256(DB_PATH) : null;

                const countEst = db.prepare("SELECT count(*) as c FROM estudiantes").get().c;
                const countMov = db.prepare("SELECT count(*) as c FROM movimientos").get().c;
                const sumIng = db.prepare("SELECT coalesce(sum(monto), 0) as s FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado'").get().s;
                const countDoc = db.prepare("SELECT count(*) as c FROM docentes").get().c;

                // Ultimo backup en la carpeta
                const files = fs.readdirSync(BACKUPS_DIR).filter(f => f.endsWith('.db'));
                let ultimoBackup = null;
                if (files.length > 0) {
                    files.sort((a, b) => {
                        return fs.statSync(path.join(BACKUPS_DIR, b)).mtimeMs - fs.statSync(path.join(BACKUPS_DIR, a)).mtimeMs;
                    });
                    const ultStat = fs.statSync(path.join(BACKUPS_DIR, files[0]));
                    ultimoBackup = {
                        nombre: files[0],
                        fecha: ultStat.mtime.toLocaleString('es-PE'),
                        tamano: (Math.round((ultStat.size / 1024) * 10) / 10) + ' KB'
                    };
                }

                sendJSON(res, {
                    db: {
                        nombre: 'Respaldo_CETPRO_SanMiguel_BD.db',
                        tamano: dbSizeKB > 1024 ? `${(dbSizeKB / 1024).toFixed(2)} MB` : `${dbSizeKB} KB`,
                        bytes: dbStat ? dbStat.size : 0,
                        fecha_modificacion: dbStat ? dbStat.mtime.toLocaleString('es-PE') : '--',
                        sha256: dbSha
                    },
                    excel: {
                        nombre: 'Respaldo_CETPRO_SanMiguel_Excel.xlsx',
                        hojas: 12
                    },
                    stats: {
                        estudiantes: countEst,
                        movimientos: countMov,
                        docentes: countDoc,
                        total_ingresos: sumIng
                    },
                    ultimo_respaldo_seguridad: ultimoBackup
                });
                return;
            } catch (err) {
                console.error("Error al obtener estado actual:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // -------------------------------------------------------------
        // APIS PARA GESTIÓN MULTIANUAL Y CIERRE DE AÑO ESCOLAR / FISCAL
        // -------------------------------------------------------------
        // Obtener catálogo de años lectivos, estado y paquetes de cierre
        if (pathname === '/api/sistema/anios' && method === 'GET') {
            try {
                const rows = db.prepare("SELECT * FROM anios_lectivos ORDER BY anio DESC").all();
                const cfgAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
                const anioActivo = cfgAnio ? cfgAnio.valor : '2026';

                const resultado = rows.map(r => {
                    const liveStats = db.prepare(`
                        SELECT 
                            COALESCE(SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as ing,
                            COALESCE(SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as egr,
                            COUNT(*) as cant_mov
                        FROM movimientos WHERE anio = ? OR substr(fecha, 1, 4) = ?
                    `).get(r.anio, String(r.anio));

                    const cantEst = r.anio == 2026
                        ? (db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c || 0)
                        : (db.prepare(`
                            SELECT COUNT(DISTINCT COALESCE(NULLIF(TRIM(dni), ''), LOWER(TRIM(nombre)))) as c FROM movimientos 
                            WHERE (anio = ? OR substr(fecha, 1, 4) = ?) AND rol = 'Estudiante'
                        `).get(r.anio, String(r.anio)).c || 0);

                    return {
                        ...r,
                        total_ingresos: liveStats ? (liveStats.ing || r.total_ingresos) : r.total_ingresos,
                        total_egresos: liveStats ? (liveStats.egr || r.total_egresos) : r.total_egresos,
                        saldo_actual: (liveStats ? (liveStats.ing || 0) - (liveStats.egr || 0) : 0),
                        total_movimientos: liveStats ? (liveStats.cant_mov || r.total_movimientos) : r.total_movimientos,
                        total_estudiantes: cantEst,
                        es_activo: String(r.anio) === String(anioActivo)
                    };
                });

                const cierresFiles = [];
                if (fs.existsSync(CIERRES_ANUALES_DIR)) {
                    const files = fs.readdirSync(CIERRES_ANUALES_DIR);
                    for (const f of files) {
                        if (f.endsWith('.zip') || f.endsWith('.db') || f.endsWith('.json')) {
                            const st = fs.statSync(path.join(CIERRES_ANUALES_DIR, f));
                            const shaFile = path.join(CIERRES_ANUALES_DIR, `${f}.sha256`);
                            let hash = null;
                            if (fs.existsSync(shaFile)) {
                                hash = fs.readFileSync(shaFile, 'utf8').split(' ')[0].trim();
                            } else {
                                hash = calcSHA256(path.join(CIERRES_ANUALES_DIR, f));
                            }
                            cierresFiles.push({
                                nombre: f,
                                tamano: Math.round((st.size / 1024) * 10) / 10 + ' KB',
                                bytes: st.size,
                                fecha: st.mtime.toLocaleString('es-PE'),
                                es_zip: f.endsWith('.zip'),
                                es_db: f.endsWith('.db'),
                                es_json: f.endsWith('.json'),
                                sha256: hash
                            });
                        }
                    }
                    cierresFiles.sort((a, b) => b.bytes - a.bytes);
                }

                sendJSON(res, {
                    success: true,
                    anio_activo: anioActivo,
                    anios: resultado,
                    archivos_cierre: cierresFiles
                });
                return;
            } catch (err) {
                console.error("Error al obtener años:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // Ejecutar Cierre Anual y generar paquete sellado con backup
        if (pathname === '/api/sistema/cierre-anual' && method === 'POST') {
            try {
                const body = await parseBody(req);
                const cfgAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
                const rawAnio = String(body.anio !== undefined ? body.anio : (cfgAnio ? cfgAnio.valor : '2026')).trim();
                if (!/^\d{4}$/.test(rawAnio)) {
                    sendJSON(res, { error: "Año inválido para cierre anual (use formato YYYY, ej: 2026)." }, 400);
                    return;
                }
                const anioInt = parseInt(rawAnio, 10);
                if (anioInt < 2020 || anioInt > 2100) {
                    sendJSON(res, { error: "Año fuera de rango permitido (2020–2100)." }, 400);
                    return;
                }
                const existeAnio = db.prepare("SELECT anio FROM anios_lectivos WHERE anio = ?").get(anioInt);
                if (!existeAnio) {
                    sendJSON(res, { error: `El año lectivo ${anioInt} no se encuentra registrado.` }, 404);
                    return;
                }
                const result = ejecutarCierreAnual(anioInt, body.notas || '');
                sendJSON(res, result);
                return;
            } catch (err) {
                console.error("Error en cierre anual:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // Aperturar un nuevo año lectivo
        if (pathname === '/api/sistema/apertura-anio' && method === 'POST') {
            try {
                const body = await parseBody(req);
                const rawAnio = String(body.anio || '').trim();
                if (!/^\d{4}$/.test(rawAnio)) {
                    sendJSON(res, { error: "Debe indicar un año numérico válido de 4 dígitos (ej: 2027)" }, 400);
                    return;
                }
                const anioInt = parseInt(rawAnio, 10);
                if (anioInt < 2020 || anioInt > 2100) {
                    sendJSON(res, { error: "Año fuera de rango permitido (2020–2100)" }, 400);
                    return;
                }
                const result = ejecutarAperturaAnio(anioInt, {
                    transferir_saldo: !!body.transferir_saldo,
                    correlativo_inicio: body.correlativo_inicio || '000001',
                    notas: body.notas || ''
                });
                sendJSON(res, result);
                return;
            } catch (err) {
                console.error("Error al aperturar año:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // Cambiar año activo de operación en configuración
        if (pathname === '/api/sistema/cambiar-anio-activo' && method === 'POST') {
            try {
                const body = await parseBody(req);
                const anio = String(body.anio || '').trim();
                if (!/^\d{4}$/.test(anio)) {
                    sendJSON(res, { error: "Año inválido. Ingrese un año numérico de 4 dígitos (ej: 2026)." }, 400);
                    return;
                }
                const anioInt = parseInt(anio, 10);
                if (anioInt < 2020 || anioInt > 2100) {
                    sendJSON(res, { error: "Año fuera de rango permitido (2020–2100)." }, 400);
                    return;
                }
                const rowAnio = db.prepare("SELECT anio, correlativo_inicio FROM anios_lectivos WHERE anio = ?").get(anioInt);
                if (!rowAnio) {
                    sendJSON(res, { error: `El año ${anioInt} no existe en el catálogo de años lectivos. Debe aperturarlo primero.` }, 404);
                    return;
                }
                db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', ?)").run(anio);

                // Sincronizar correlativo inicial correspondiente a ese año
                const corrAnio = (rowAnio && rowAnio.correlativo_inicio) ? rowAnio.correlativo_inicio : (anioInt === 2026 ? '000601' : '000001');
                db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', ?)").run(corrAnio);
                const prox = obtenerProximoCorrelativoAnio(anioInt);

                sendJSON(res, {
                    success: true,
                    anio_activo: anio,
                    correlativo_inicio: corrAnio,
                    proximo_comprobante: prox.proximo_comprobante,
                    mensaje: `Año lectivo ${anio} seleccionado como año activo del sistema (Boleta inicia en ${corrAnio}).`
                });
                return;
            } catch (err) {
                console.error("Error cambiando año activo:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // Eliminar un año secundario (ej. 2027) conservando siempre el 2026 oficial
        if ((pathname.startsWith('/api/sistema/anios/eliminar/') || (pathname.startsWith('/api/sistema/anios/') && method === 'DELETE')) && (method === 'DELETE' || method === 'POST')) {
            const rawTail = pathname.split('/').pop();
            if (!/^\d{4}$/.test(rawTail)) {
                sendJSON(res, { error: "Año inválido." }, 400);
                return;
            }
            const anioTarget = parseInt(rawTail, 10);
            if (!anioTarget || isNaN(anioTarget)) {
                sendJSON(res, { error: "Año inválido." }, 400);
                return;
            }
            if (anioTarget === 2026) {
                sendJSON(res, { error: "No es posible eliminar el año oficial principal 2026." }, 400);
                return;
            }
            const rowTarget = db.prepare("SELECT anio FROM anios_lectivos WHERE anio = ?").get(anioTarget);
            if (!rowTarget) {
                sendJSON(res, { error: `El año ${anioTarget} no existe.` }, 404);
                return;
            }
            try {
                // Localizar estudiantes creados exclusivamente dentro del año a eliminar para no dejar huérfanos en 2026
                const nombresAnio = db.prepare(`
                    SELECT DISTINCT LOWER(TRIM(nombre)) as nom, TRIM(COALESCE(dni, '')) as dni
                    FROM movimientos
                    WHERE (anio = ? OR strftime('%Y', fecha) = ?) AND rol = 'Estudiante'
                `).all(anioTarget, String(anioTarget));

                db.prepare("DELETE FROM movimientos WHERE anio = ? OR strftime('%Y', fecha) = ?").run(anioTarget, String(anioTarget));
                db.prepare("DELETE FROM anios_lectivos WHERE anio = ?").run(anioTarget);
                db.prepare("DELETE FROM estudiantes WHERE codigo LIKE ?").run(`EST-${anioTarget}-%`);

                for (const item of nombresAnio) {
                    const tieneOtrosMovs = db.prepare(`
                        SELECT 1 FROM movimientos
                        WHERE rol = 'Estudiante' AND (LOWER(TRIM(nombre)) = ? OR (LENGTH(?) >= 6 AND TRIM(COALESCE(dni, '')) = ?))
                        LIMIT 1
                    `).get(item.nom, item.dni, item.dni);
                    if (!tieneOtrosMovs) {
                        db.prepare(`
                            DELETE FROM estudiantes
                            WHERE LOWER(TRIM(nombre)) = ? AND (LENGTH(?) < 6 OR TRIM(COALESCE(dni, '')) = ?)
                        `).run(item.nom, item.dni, item.dni);
                    }
                }

                db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
                db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', '000601')").run();

                if (fs.existsSync(CIERRES_ANUALES_DIR)) {
                    const files = fs.readdirSync(CIERRES_ANUALES_DIR);
                    for (const f of files) {
                        if (f.includes(String(anioTarget))) {
                            try { fs.unlinkSync(path.join(CIERRES_ANUALES_DIR, f)); } catch(e) {}
                        }
                    }
                }

                guardarLibroExcelEnDisco();

                sendJSON(res, {
                    success: true,
                    mensaje: `Año ${anioTarget} eliminado exitosamente. El sistema opera exclusivamente en 2026.`
                });
                return;
            } catch (err) {
                console.error("Error al eliminar año:", err);
                sendJSON(res, { error: err.message }, 500);
                return;
            }
        }

        // Descarga directa de archivos de cierres anuales
        if (pathname.startsWith('/api/sistema/cierre-anual/descargar/') && method === 'GET') {
            const rawName = path.basename(pathname.replace('/api/sistema/cierre-anual/descargar/', ''));
            const filePath = path.join(CIERRES_ANUALES_DIR, rawName);
            if (!fs.existsSync(filePath)) {
                sendJSON(res, { error: "Archivo de cierre anual no encontrado: " + rawName }, 404);
                return;
            }
            const ext = path.extname(rawName).toLowerCase();
            const contentType = ext === '.zip' ? 'application/zip' : (ext === '.json' ? 'application/json' : 'application/octet-stream');
            res.writeHead(200, {
                'Content-Type': contentType,
                'Content-Disposition': `attachment; filename="${rawName}"`
            });
            fs.createReadStream(filePath).pipe(res);
            return;
        }

        // 5. Reestablecer sistema desde archivo subido (.db o .zip) por el usuario
        if (pathname === '/api/backups/restablecer-archivo' && method === 'POST') {
            let tempPath = null;
            try {
                const rawBuffer = await readRawBody(req);
                if (!rawBuffer || rawBuffer.length === 0) {
                    sendJSON(res, { error: "No se recibieron datos de archivo." }, 400);
                    return;
                }

                let fileBuffer = null;
                let fileName = 'respaldo_subido.db';

                const contentType = req.headers['content-type'] || '';
                if (contentType.includes('application/json')) {
                    const parsed = JSON.parse(rawBuffer.toString('utf8'));
                    if (!parsed.fileBase64) {
                        sendJSON(res, { error: "Datos de archivo base64 no proporcionados." }, 400);
                        return;
                    }
                    fileBuffer = Buffer.from(parsed.fileBase64, 'base64');
                    if (parsed.fileName) fileName = parsed.fileName;
                } else {
                    fileBuffer = rawBuffer;
                    if (req.headers['x-file-name']) {
                        fileName = decodeURIComponent(req.headers['x-file-name']);
                    }
                }

                // Si es un archivo ZIP, extraer el archivo .db
                if (fileName.toLowerCase().endsWith('.zip') || (fileBuffer.length > 4 && fileBuffer[0] === 0x50 && fileBuffer[1] === 0x4B)) {
                    if (!AdmZip) AdmZip = require('adm-zip');
                    const zip = new AdmZip(fileBuffer);
                    const dbEntry = zip.getEntries().find(e => e.entryName.toLowerCase().endsWith('.db'));
                    if (!dbEntry) {
                        sendJSON(res, { error: "El archivo ZIP cargado no contiene ningún archivo de base de datos (.db)." }, 400);
                        return;
                    }
                    fileBuffer = dbEntry.getData();
                    fileName = dbEntry.entryName;
                }

                // Guardar en archivo temporal para verificar antes de sobreescribir la BD activa
                tempPath = path.join(BACKUPS_DIR, `temp_verify_${Date.now()}.db`);
                fs.writeFileSync(tempPath, fileBuffer);

                // Verificación de integridad SQLite
                const testDb = new DatabaseSync(tempPath);
                const integrity = testDb.prepare("PRAGMA integrity_check").get();
                if (!integrity || integrity.integrity_check !== 'ok') {
                    testDb.close();
                    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
                    sendJSON(res, { error: "El archivo seleccionado no es una base de datos SQLite válida o está dañado." }, 400);
                    return;
                }

                // Verificar que tenga las tablas institucionales requeridas
                const tables = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
                if (!tables.includes('estudiantes') || !tables.includes('movimientos')) {
                    testDb.close();
                    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
                    sendJSON(res, { error: "El archivo no corresponde al sistema Educaja Pro CETPRO (faltan tablas 'estudiantes' o 'movimientos')." }, 400);
                    return;
                }

                const countEst = testDb.prepare("SELECT count(*) as c FROM estudiantes").get().c;
                const countMov = testDb.prepare("SELECT count(*) as c FROM movimientos").get().c;
                const sumIng = testDb.prepare("SELECT coalesce(sum(monto), 0) as s FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado'").get().s;
                const countDoc = tables.includes('docentes') ? testDb.prepare("SELECT count(*) as c FROM docentes").get().c : 0;
                testDb.close();

                // 1. Resguardo de seguridad preventivo antes de sobrescribir
                generarRespaldoCompleto("Pre_Restablecimiento");

                // 2. Cerrar base de datos activa
                db.close();

                // 3. Sobrescribir archivo de base de datos
                fs.copyFileSync(tempPath, DB_PATH);
                if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);

                // 4. Reabrir base de datos
                db = new DatabaseSync(DB_PATH);

                // 5. Actualizar libro Excel en disco
                guardarLibroExcelEnDisco();

                console.log(`[RESTABLECIMIENTO EXITOSO] Desde: ${fileName} | Estudiantes: ${countEst} | Movimientos: ${countMov} | Ingresos: S/. ${sumIng}`);

                sendJSON(res, {
                    success: true,
                    message: `¡Sistema reestablecido exitosamente desde el archivo "${fileName}"!`,
                    stats: {
                        estudiantes: countEst,
                        movimientos: countMov,
                        docentes: countDoc,
                        total_ingresos: sumIng
                    }
                });
                return;
            } catch (restErr) {
                if (tempPath && fs.existsSync(tempPath)) {
                    try { fs.unlinkSync(tempPath); } catch(e) {}
                }
                try { db = new DatabaseSync(DB_PATH); } catch(e) {}
                console.error("Error al reestablecer archivo:", restErr);
                sendJSON(res, { error: "Error durante el reestablecimiento: " + restErr.message }, 500);
                return;
            }
        }

        // Restaurar base de datos desde un respaldo .db
        if (pathname.startsWith('/api/backups/restaurar/') && method === 'POST') {
            const fileName = path.basename(pathname.replace('/api/backups/restaurar/', ''));
            const filePath = path.join(BACKUPS_DIR, fileName);

            if (!fileName.endsWith('.db') || !fs.existsSync(filePath)) {
                sendJSON(res, { error: "Solo se puede restaurar desde una copia de base de datos válida (.db)" }, 400);
                return;
            }

            try {
                // Crear un respaldo de seguridad previo antes de restaurar
                generarRespaldoCompleto("Pre_Restauracion");
                db.close();
                fs.copyFileSync(filePath, DB_PATH);
                db = new DatabaseSync(DB_PATH);
                guardarLibroExcelEnDisco();
                sendJSON(res, { success: true, message: `Base de datos restaurada correctamente al punto de: ${fileName}` });
            } catch (restoreErr) {
                db = new DatabaseSync(DB_PATH);
                sendJSON(res, { error: `Error durante la restauración: ${restoreErr.message}` }, 500);
            }
            return;
        }

        // -------------------------------------------------------------
        // 4. API: EXPORTAR A EXCEL / CSV (GENERA RESPALDO AUTOMÁTICO)
        // -------------------------------------------------------------
        if (pathname === '/api/exportar/csv' && method === 'GET') {
            // Creamos automáticamente el respaldo al exportar la base de datos
            const resultado = generarRespaldoCompleto("Auto_Exportacion");

            res.writeHead(200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="${resultado.csvFile}"`
            });
            res.end(resultado.csvContent);
            return;
        }

        // Exportar Estado de Resultados Mensuales directamente a Excel/CSV
        if (pathname === '/api/exportar/resultados' && method === 'GET') {
            const hoy = new Date();
            const yearStr = parsedUrl.searchParams.get('year') || String(hoy.getFullYear());
            const mesesCompletos = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

            let csv = '\uFEFF'; // BOM para compatibilidad con Excel
            csv += `CETPRO SAN MIGUEL - MICAELA BASTIDAS PUYUCAMA\r\n`;
            csv += `ESTADO OFICIAL DE RESULTADOS MENSUALES (INGRESOS VS EGRESOS) - AÑO ${yearStr}\r\n\r\n`;
            csv += `Mes,Dinero Ingresado (S/.),Dinero Salido (S/.),Resultado Neto (S/.),Margen Operativo,Estado Financiero,Saldo Acumulado en Caja (S/.)\r\n`;

            let acum = 0;
            let totIng = 0;
            let totEgr = 0;

            for (let m = 1; m <= 12; m++) {
                const mStr = String(m).padStart(2, '0');
                const rowM = db.prepare(`
                    SELECT 
                        COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as ing,
                        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as egr
                    FROM movimientos 
                    WHERE (strftime('%Y', fecha) = ? AND strftime('%m', fecha) = ?)
                       OR (? = '10' AND anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = ''))
                `).get(yearStr, mStr, mStr, Number(yearStr));

                const ing = rowM ? rowM.ing : 0;
                const egr = rowM ? rowM.egr : 0;
                const neto = ing - egr;
                acum += neto;
                totIng += ing;
                totEgr += egr;

                let estado = 'Sin Movimiento';
                if (ing > 0 || egr > 0) {
                    estado = neto > 0 ? 'Superávit' : (neto < 0 ? 'Déficit' : 'Equilibrado');
                }
                const margen = ing > 0 ? `${((neto / ing) * 100).toFixed(1)}%` : '-';

                csv += `"${mesesCompletos[m - 1]}",${ing.toFixed(2)},${egr.toFixed(2)},${neto.toFixed(2)},"${margen}","${estado}",${acum.toFixed(2)}\r\n`;
            }

            const netoAnual = totIng - totEgr;
            const margenAnual = totIng > 0 ? `${((netoAnual / totIng) * 100).toFixed(1)}%` : '-';
            const estadoAnual = netoAnual > 0 ? 'SUPERAVIT ANUAL' : (netoAnual < 0 ? 'DEFICIT ANUAL' : 'EQUILIBRADO');

            csv += `\r\n"TOTALES ANUALES ACUMULADOS",${totIng.toFixed(2)},${totEgr.toFixed(2)},${netoAnual.toFixed(2)},"${margenAnual}","${estadoAnual}",${acum.toFixed(2)}\r\n`;

            const fileName = `Resultados_Mensuales_CETPRO_${yearStr}.csv`;
            res.writeHead(200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="${fileName}"`
            });
            res.end(csv);
            return;
        }

        // Descargar libro Excel oficial (.xlsx) multi-hoja completo actualizado en vivo
        if (pathname === '/api/exportar/excel' && method === 'GET') {
            const wb = generarLibroExcelActualizado();
            if (wb && XLSX) {
                const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
                res.writeHead(200, {
                    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'Content-Length': buf.length,
                    'Content-Disposition': `attachment; filename="${EXCEL_FILENAME}"`
                });
                res.end(buf);
                return;
            }

            let excelPath = EXCEL_PATH;
            if (!fs.existsSync(excelPath) && !IS_DEMO) {
                excelPath = path.join(ROOT_DIR, 'archivos_historicos_excel', 'CEPRO_Control_MICAELA_BASTIDAS_LLENO-5.xlsm');
            }
            if (!fs.existsSync(excelPath) && !IS_DEMO) {
                excelPath = path.join(__dirname, 'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx');
            }
            if (fs.existsSync(excelPath)) {
                const stat = fs.statSync(excelPath);
                res.writeHead(200, {
                    'Content-Type': 'application/vnd.ms-excel.sheet.macroEnabled.12',
                    'Content-Length': stat.size,
                    'Content-Disposition': 'attachment; filename="CEPRO_Control_MICAELA_BASTIDAS_LLENO-5.xlsm"'
                });
                fs.createReadStream(excelPath).pipe(res);
                return;
            } else {
                sendJSON(res, { error: "Archivo Excel no encontrado en el servidor" }, 404);
                return;
            }
        }

        // Exportar Hoja Específica seleccionada en el área de trabajo (CSV/Excel con diseño y formato)
        if (pathname === '/api/exportar/hoja' && method === 'GET') {
            const sheet = parsedUrl.searchParams.get('sheet') || 'estudiantes';
            let csv = '\uFEFF';
            let filename = 'Hoja_CETPRO.csv';

            if (sheet === 'control-pagos') {
                filename = 'Hoja_CONTROL_PAGOS_CETPRO_2026.csv';
                csv += "CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA\r\n";
                csv += "CONTROL DE PAGOS POR MES (MATRIZ ENERO A DICIEMBRE 2026)\r\n\r\n";
                csv += "N°,DNI,Estudiante,Grupo / Sección,Matrícula,Ene,Feb,Mar,Abr,May,Jun,Jul,Ago,Set,Oct,Nov,Dic,Total Pagado (S/.),Deuda (S/.)\r\n";
                const ests = db.prepare("SELECT * FROM estudiantes ORDER BY id ASC").all();
                ests.forEach((e, idx) => {
                    const pagosEst = db.prepare("SELECT monto, concepto, fecha FROM movimientos WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?)) AND tipo = 'Ingreso' AND estado = 'Pagado'").all(e.nombre);
                    const totalPag = pagosEst.reduce((acc, p) => acc + (p.monto || 0), 0);
                    const cuotaBase = 150;
                    const deuda = Math.max(0, cuotaBase - totalPag);
                    const tieneMat = pagosEst.some(p => (p.concepto || '').toLowerCase().includes('matr') || (p.concepto || '').toLowerCase().includes('mantenimiento')) ? 'SI' : '-';
                    const mes = (m) => pagosEst.some(p => {
                        const f = p.fecha || '';
                        return f.includes('-' + String(m).padStart(2, '0') + '-');
                    }) ? 'PAGADO' : '-';
                    csv += `"${idx + 1}","${e.dni || e.codigo || '-'}","${e.nombre}","${e.grupo || '-'}","${tieneMat}","${mes(1)}","${mes(2)}","${mes(3)}","${mes(4)}","${mes(5)}","${mes(6)}","${mes(7)}","${mes(8)}","${mes(9)}","${mes(10)}","${mes(11)}","${mes(12)}",${totalPag.toFixed(2)},${deuda.toFixed(2)}\r\n`;
                });
            } else if (sheet === 'diario') {
                const fParam = parsedUrl.searchParams.get('fecha') || new Date().toISOString().split('T')[0];
                filename = `Hoja_DIARIO_Y_NOTAS_${fParam}_CETPRO.csv`;
                csv += "CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA\r\n";
                csv += `DIARIO DE CAJA Y BITÁCORA DE CLASE - FECHA: ${fParam}\r\n\r\n`;
                csv += "N° Recibo,Estudiante / Persona,Grupo / Especialidad,Encargado de Clase,Concepto / Nota,Monto (S/.),Método\r\n";
                const movs = db.prepare("SELECT * FROM movimientos WHERE fecha = ? ORDER BY id DESC").all(fParam);
                movs.forEach(m => {
                    csv += `"REC-${String(m.id).padStart(5, '0')}","${m.nombre}","${m.grupo || '-'}","${m.encargado || '-'}","${m.concepto}",${m.monto.toFixed(2)},"${m.metodo_pago || 'Efectivo'}"\r\n`;
                });
                csv += "\r\n\r\nBITÁCORA OFICIAL DE NOTAS Y ACTIVIDADES PEDAGÓGICAS (HOJA NOTAS)\r\n";
                csv += "Código Grupo,Especialidad / Grupo,Docente Encargado(a),Actividad Realizada / Tema Desarrollado,Observaciones Pedagógicas\r\n";
                const grupos = db.prepare("SELECT * FROM grupos ORDER BY id ASC").all();
                grupos.forEach((g, idx) => {
                    csv += `"G${String(idx + 1).padStart(2, '0')}","${g.nombre}","${g.encargado || '-'}","Práctica y avance modular de taller","Asistencia y desarrollo de actividades al día"\r\n`;
                });
            } else if (sheet === 'estudiantes') {
                filename = 'Hoja_ESTUDIANTES_CETPRO.csv';
                csv += "CEPRO MICAELA BASTIDAS  ·  ESTUDIANTES\r\n";
                csv += "Nómina Oficial y Control de Pagos\r\n\r\n";
                csv += "ID,DNI,Apellidos y nombres,Teléfono,Grupo / Sección,Docente,Total Pagado (S/.),DEUDA (S/.),Estado,Último pago\r\n";
                const rows = db.prepare(`
                    SELECT e.id, e.codigo, e.nombre, e.telefono, e.grupo,
                           COALESCE((SELECT encargado FROM grupos g WHERE g.nombre = e.grupo), 'Docente Asignado') as docente,
                           COALESCE((SELECT SUM(monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND tipo = 'Ingreso' AND estado = 'Pagado'), 0) as pagado,
                           COALESCE((SELECT SUM(monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND tipo = 'Ingreso' AND estado = 'Pendiente'), 0) as deuda
                    FROM estudiantes e ORDER BY e.id ASC
                `).all();
                rows.forEach(r => {
                    const estado = r.deuda > 0 ? 'Con Deuda' : 'Al Día';
                    csv += `"${r.id}","${r.codigo}","${r.nombre}","${r.telefono || '-'}","${r.grupo}","${r.docente}",${r.pagado.toFixed(2)},${r.deuda.toFixed(2)},"${estado}","2026"\r\n`;
                });
            } else if (sheet === 'grupos') {
                filename = 'Hoja_GRUPOS_Y_DOCENTES_CETPRO.csv';
                csv += "CEPRO MICAELA BASTIDAS  ·  GRUPOS Y DOCENTES\r\n";
                csv += "Organización por Especialidad y Encargado de Clase\r\n\r\n";
                csv += "Código,Grupo / Especialidad,Docente a cargo,Horario,Aula / Taller,Turno,Estudiantes,Cobrado en el año (S/.)\r\n";
                const rows = db.prepare(`
                    SELECT g.id, g.nombre, g.encargado, g.horario, g.aula_taller, g.turno,
                           (SELECT COUNT(*) FROM estudiantes e WHERE e.grupo = g.nombre) as total_alumnos,
                           (SELECT COALESCE(SUM(monto), 0) FROM movimientos m WHERE m.grupo = g.nombre AND tipo = 'Ingreso' AND estado = 'Pagado') as total_ingresos
                    FROM grupos g ORDER BY g.id ASC
                `).all();
                rows.forEach(r => {
                    csv += `"G0${r.id}","${r.nombre}","${r.encargado}","${r.horario || '-'}","${r.aula_taller || '-'}","${r.turno}",${r.total_alumnos},${r.total_ingresos.toFixed(2)}\r\n`;
                });
            } else if (sheet === 'ingresos') {
                filename = 'Hoja_INGRESOS_CETPRO.csv';
                csv += "CEPRO MICAELA BASTIDAS  ·  REGISTRO DE INGRESOS (ENTRADAS)\r\n";
                csv += "Libro de Caja - Movimientos de Entrada\r\n\r\n";
                csv += "N° Recibo,Fecha,Estudiante / Persona,Grupo / Sección,Encargado,Concepto / Nota,Forma de pago,Monto (S/.)\r\n";
                const rows = db.prepare("SELECT * FROM movimientos WHERE tipo = 'Ingreso' ORDER BY id ASC").all();
                rows.forEach(r => {
                    csv += `"REC-${String(r.id).padStart(5, '0')}","${r.fecha}","${r.nombre}","${r.grupo || '-'}","${r.encargado || '-'}","${r.concepto}","${r.metodo_pago || 'Efectivo'}",${r.monto.toFixed(2)}\r\n`;
                });
            } else if (sheet === 'deudores') {
                filename = 'Hoja_DEUDORES_CETPRO.csv';
                csv += "CEPRO MICAELA BASTIDAS  ·  ESTUDIANTES QUE DEBEN\r\n";
                csv += "Control de Pagos Pendientes y Vencimientos\r\n\r\n";
                csv += "ID,Estudiante,Grupo / Especialidad,Docente,Teléfono,Total Pagado (S/.),DEUDA PENDIENTE (S/.)\r\n";
                const rows = db.prepare(`
                    SELECT e.id, e.nombre, e.grupo, e.telefono,
                           COALESCE((SELECT encargado FROM grupos g WHERE g.nombre = e.grupo), 'Docente') as docente,
                           COALESCE((SELECT SUM(monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND tipo = 'Ingreso' AND estado = 'Pagado'), 0) as pagado,
                           COALESCE((SELECT SUM(monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND tipo = 'Ingreso' AND estado = 'Pendiente'), 0) as deuda
                    FROM estudiantes e
                    WHERE (SELECT SUM(monto) FROM movimientos m WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(e.nombre)) AND tipo = 'Ingreso' AND estado = 'Pendiente') > 0
                    ORDER BY deuda DESC
                `).all();
                rows.forEach(r => {
                    csv += `"${r.id}","${r.nombre}","${r.grupo}","${r.docente}","${r.telefono || '-'}","${r.pagado.toFixed(2)}","${r.deuda.toFixed(2)}"\r\n`;
                });
            } else if (sheet === 'docentes') {
                filename = 'Hoja_DOCENTES_CETPRO.csv';
                csv += "CEPRO MICAELA BASTIDAS  ·  DOCENTES\r\n";
                csv += "Docentes Encargados y Control Financiero Anual\r\n\r\n";
                csv += "ID,Apellidos y nombres del docente,Especialidad,Turno,Teléfono,Grupos a cargo,Estudiantes a cargo,Cobrado en el año (S/.)\r\n";
                const rows = db.prepare(`
                    SELECT d.id, d.nombre, d.especialidad, d.turno, d.telefono,
                           COALESCE((SELECT COUNT(*) FROM grupos g WHERE g.encargado = d.nombre), 1) as grupos_count,
                           COALESCE((SELECT COUNT(*) FROM estudiantes e WHERE e.grupo IN (SELECT nombre FROM grupos g WHERE g.encargado = d.nombre)), 0) as total_est,
                           COALESCE((SELECT SUM(m.monto) FROM movimientos m WHERE (m.encargado = d.nombre OR m.grupo IN (SELECT nombre FROM grupos g WHERE g.encargado = d.nombre)) AND m.tipo = 'Ingreso' AND m.estado = 'Pagado'), 0) as cobrado
                    FROM docentes d ORDER BY d.id ASC
                `).all();
                rows.forEach(r => {
                    csv += `"${r.id}","${r.nombre}","${r.especialidad}","${r.turno}","${r.telefono || '-'}","${r.grupos_count}","${r.total_est}",${r.cobrado.toFixed(2)}\r\n`;
                });
            } else {
                // Export genérico de movimientos
                filename = `Hoja_${sheet.toUpperCase()}_CETPRO.csv`;
                csv += "CEPRO MICAELA BASTIDAS  ·  LIBRO GENERAL\r\n\r\n";
                csv += "N° Recibo,Fecha,Estudiante / Persona,Grupo / Sección,Encargado,Tipo,Concepto,Monto (S/.)\r\n";
                const rows = db.prepare("SELECT * FROM movimientos ORDER BY id DESC").all();
                rows.forEach(r => {
                    csv += `"REC-${String(r.id).padStart(5, '0')}","${r.fecha}","${r.nombre}","${r.grupo || '-'}","${r.encargado || '-'}","${r.tipo}","${r.concepto}",${r.monto.toFixed(2)}\r\n`;
                });
            }

            res.writeHead(200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="${filename}"`
            });
            res.end(csv);
            return;
        }

        // Endpoint para la hoja DIARIO (ingresos, gastos y notas del día por fecha)
        if (pathname === '/api/diario' && method === 'GET') {
            const hoyStr = new Date().toISOString().split('T')[0];
            const fecha = parsedUrl.searchParams.get('fecha') || hoyStr;

            const ingRow = db.prepare("SELECT COALESCE(SUM(monto), 0) as total, COUNT(*) as count FROM movimientos WHERE fecha = ? AND tipo = 'Ingreso' AND estado = 'Pagado'").get(fecha);
            const egrRow = db.prepare("SELECT COALESCE(SUM(monto), 0) as total, COUNT(*) as count FROM movimientos WHERE fecha = ? AND tipo = 'Egreso' AND estado = 'Pagado'").get(fecha);

            const movsDelDia = db.prepare("SELECT * FROM movimientos WHERE fecha = ? ORDER BY id DESC").all(fecha);

            const metodos = db.prepare(`
                SELECT COALESCE(metodo_pago, 'Efectivo') as metodo, COALESCE(SUM(monto), 0) as total, COUNT(*) as count 
                FROM movimientos 
                WHERE fecha = ? AND tipo = 'Ingreso' AND estado = 'Pagado'
                GROUP BY metodo_pago
            `).all(fecha);

            let totalEfectivo = 0, totalYape = 0, totalTransf = 0;
            metodos.forEach(m => {
                const met = (m.metodo || '').toLowerCase();
                if (met.includes('yape') || met.includes('plin') || met.includes('digital')) totalYape += m.total;
                else if (met.includes('transf') || met.includes('banc') || met.includes('depósito')) totalTransf += m.total;
                else totalEfectivo += m.total;
            });

            sendJSON(res, {
                fecha,
                ingresos: ingRow ? ingRow.total : 0,
                pagos_count: ingRow ? ingRow.count : 0,
                egresos: egrRow ? egrRow.total : 0,
                saldo: (ingRow ? ingRow.total : 0) - (egrRow ? egrRow.total : 0),
                movimientos: movsDelDia,
                desglose_metodos: {
                    efectivo: totalEfectivo,
                    yape: totalYape,
                    transferencia: totalTransf
                }
            });
            return;
        }

        // -------------------------------------------------------------
        // 5. API: STATS GENERALES Y DASHBOARD
        // -------------------------------------------------------------
        // -------------------------------------------------------------
        // ENDPOINT: SALUD E INTEGRIDAD DEL SISTEMA (FASE 1 Y 2)
        // -------------------------------------------------------------
        if (pathname === '/api/sistema/diagnostico-completo' && method === 'GET') {
            try {
                const pragma = db.prepare('PRAGMA integrity_check').get();
                const totalMovs = db.prepare("SELECT count(*) as c, COALESCE(SUM(monto), 0) as sum FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado'").get();
                const totalEst = db.prepare('SELECT count(*) as c FROM estudiantes').get().c;
                const totalDoc = db.prepare('SELECT count(*) as c FROM docentes').get().c;
                const totalGrp = db.prepare('SELECT count(*) as c FROM grupos').get().c;
                const totalCarr = db.prepare('SELECT count(*) as c FROM carreras').get().c;

                const excelPath = EXCEL_PATH;
                const excelExists = fs.existsSync(excelPath);
                let excelStats = { existe: excelExists, hojas: [] };
                if (excelExists) {
                    const wb = XLSX.readFile(excelPath);
                    excelStats.hojas = wb.SheetNames;
                    excelStats.estudiantesCount = wb.Sheets['ESTUDIANTES'] ? XLSX.utils.sheet_to_json(wb.Sheets['ESTUDIANTES']).length : 0;
                }

                const backupsDir = BACKUPS_DIR;
                let backupCount = 0;
                if (fs.existsSync(backupsDir)) {
                    backupCount = fs.readdirSync(backupsDir).filter(f => f.endsWith('.db')).length;
                }

                sendJSON(res, {
                    orquestacion: 'EXITOSA',
                    estado: 'OPTIMO',
                    timestamp: new Date().toISOString(),
                    base_de_datos: {
                        integridad: pragma.integrity_check || 'ok',
                        movimientos: totalMovs.c,
                        total_recaudado: totalMovs.sum,
                        estudiantes: totalEst,
                        docentes: totalDoc,
                        grupos: totalGrp,
                        carreras: totalCarr
                    },
                    excel_oficial: excelStats,
                    respaldos: {
                        total_archivos: backupCount,
                        directorio: backupsDir
                    },
                    servidor: {
                        uptime_segundos: Math.floor(process.uptime()),
                        memoria_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
                        node_version: process.version
                    }
                });
            } catch (err) {
                sendJSON(res, { estado: 'ERROR', error: err.message }, 500);
            }
            return;
        }

        if (pathname === '/api/sistema/salud-integridad' && method === 'GET') {
            try {
                const integrityRow = db.prepare("PRAGMA integrity_check").get();
                const totalMovs = db.prepare("SELECT COUNT(*) as c FROM movimientos").get().c;
                const totalEst = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
                const totalDoc = db.prepare("SELECT COUNT(*) as c FROM docentes").get().c;
                const totalCarr = db.prepare("SELECT COUNT(*) as c FROM carreras").get().c;
                const totalGrup = db.prepare("SELECT COUNT(*) as c FROM grupos").get().c;
                const totalIngresos = db.prepare("SELECT COALESCE(SUM(monto), 0) as s FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado'").get().s;
                
                const excelPath = EXCEL_PATH;
                const excelExists = fs.existsSync(excelPath);
                let excelSize = 0;
                let excelMtime = null;
                if (excelExists) {
                    const st = fs.statSync(excelPath);
                    excelSize = st.size;
                    excelMtime = st.mtime.toISOString();
                }

                const backupFiles = fs.existsSync(BACKUPS_DIR) ? fs.readdirSync(BACKUPS_DIR).filter(f => f.endsWith('.db')) : [];
                const dbPath = DB_PATH;
                const dbHash = fs.existsSync(dbPath) ? calcSHA256(dbPath) : null;

                sendJSON(res, {
                    ok: true,
                    is_demo: IS_DEMO,
                    timestamp: new Date().toISOString(),
                    sqlite: {
                        estado: (integrityRow && integrityRow.integrity_check === 'ok') ? 'OPTIMO' : 'REVISAR',
                        integrity_check: integrityRow ? integrityRow.integrity_check : 'error',
                        sha256: dbHash,
                        registros: {
                            movimientos: totalMovs,
                            estudiantes: totalEst,
                            docentes: totalDoc,
                            carreras: totalCarr,
                            grupos: totalGrup
                        },
                        total_recaudado: totalIngresos
                    },
                    excel: {
                        ruta: EXCEL_FILENAME,
                        existe: excelExists,
                        tamano_bytes: excelSize,
                        ultima_modificacion: excelMtime,
                        estadisticas_escritura: excelWriteStats,
                        cola_pendiente: excelWriteQueuePending
                    },
                    respaldos: {
                        total_snapshots: backupFiles.length,
                        carpeta: IS_DEMO ? 'demo/backups/' : 'backups/'
                    }
                });
            } catch (err) {
                sendJSON(res, { ok: false, error: err.message }, 500);
            }
            return;
        }

        // -------------------------------------------------------------
        // ENDPOINTS EXCLUSIVOS DE ENTORNO DEMO (ESTADO Y RESET SEGURO)
        // -------------------------------------------------------------
        if (pathname === '/api/demo/estado' && method === 'GET') {
            sendJSON(res, {
                is_demo: IS_DEMO,
                port: PORT,
                data_dir: IS_DEMO ? 'demo/' : './',
                db_file: DB_FILENAME,
                excel_file: EXCEL_FILENAME
            });
            return;
        }

        if (pathname === '/api/demo/reset' && method === 'POST') {
            if (!IS_DEMO) {
                sendJSON(res, { success: false, error: 'Operación bloqueada: /api/demo/reset solo está permitido en MODO DEMO.' }, 403);
                return;
            }
            try {
                if (!demoModule) {
                    demoModule = require(path.join(__dirname, 'demo', 'seed_demo.js'));
                }
                const summary = demoModule.seedDemoDatabase(db, { reset: true });
                guardarLibroExcelEnDisco();
                sendJSON(res, {
                    success: true,
                    message: 'Entorno DEMO reiniciado con éxito a sus datos ficticios iniciales.',
                    summary
                });
            } catch (err) {
                sendJSON(res, { success: false, error: err.message }, 500);
            }
            return;
        }

        // -------------------------------------------------------------
        // ENDPOINT: ARQUEO DIARIO DE CAJA OFICIAL (FASE 3)
        // -------------------------------------------------------------
        if (pathname === '/api/reportes/arqueo-diario' && method === 'GET') {
            try {
                const hoyStr = new Date().toISOString().slice(0, 10);
                const fechaFiltro = parsedUrl.searchParams.get('fecha') || hoyStr;

                const saldoAntRow = db.prepare(`
                    SELECT 
                        COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) -
                        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as saldo_anterior
                    FROM movimientos 
                    WHERE fecha < ?
                `).get(fechaFiltro);
                const saldoAnterior = saldoAntRow ? Number(saldoAntRow.saldo_anterior) : 0;

                const movsDia = db.prepare(`
                    SELECT id, fecha, comprobante, nombre, dni, rol, carrera, grupo, tipo, concepto, monto, metodo_pago, estado, notas
                    FROM movimientos
                    WHERE fecha = ? AND estado = 'Pagado'
                    ORDER BY id ASC
                `).all(fechaFiltro);

                const ingresos = movsDia.filter(m => m.tipo === 'Ingreso');
                const egresos = movsDia.filter(m => m.tipo === 'Egreso');

                const totalIngresosDia = ingresos.reduce((acc, m) => acc + Number(m.monto || 0), 0);
                const totalEgresosDia = egresos.reduce((acc, m) => acc + Number(m.monto || 0), 0);
                const netoDia = totalIngresosDia - totalEgresosDia;
                const saldoCierre = saldoAnterior + netoDia;

                let rem = totalIngresosDia;
                const denom = [200, 100, 50, 20, 10, 5, 2, 1, 0.5];
                const desglose = denom.map(d => {
                    const cant = Math.floor(rem / d);
                    const sub = cant * d;
                    rem = Number((rem - sub).toFixed(2));
                    return {
                        denominacion: d >= 10 ? `Billete S/ ${d}` : `Moneda S/ ${d.toFixed(2)}`,
                        valor: d,
                        cantidad_sugerida: cant,
                        subtotal: Number(sub.toFixed(2))
                    };
                });

                const conf = obtenerConfiguracion();

                sendJSON(res, {
                    ok: true,
                    institucion: conf.nombre_institucion || "CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA",
                    ugel: conf.ugel || "UGEL SAN ROMÁN - JULIACA",
                    fecha: fechaFiltro,
                    saldo_anterior: Number(saldoAnterior.toFixed(2)),
                    ingresos_dia: {
                        total: Number(totalIngresosDia.toFixed(2)),
                        cantidad_recibos: ingresos.length,
                        detalle: ingresos
                    },
                    egresos_dia: {
                        total: Number(totalEgresosDia.toFixed(2)),
                        cantidad_movimientos: egresos.length,
                        detalle: egresos
                    },
                    saldo_cierre_dia: Number(saldoCierre.toFixed(2)),
                    efectivo_dia_neto: Number(netoDia.toFixed(2)),
                    desglose_efectivo_sugerido: desglose,
                    firmas: {
                        tesorero: conf.tesorero || "Sello y Firma del Tesorero",
                        recaudador: conf.recaudador || "Sello y Firma del Recaudador",
                        director: conf.director || "Dirección General CETPRO"
                    }
                });
            } catch (err) {
                sendJSON(res, { ok: false, error: err.message }, 500);
            }
            return;
        }

        if (pathname === '/api/stats' && method === 'GET') {
            const hoy = new Date();
            const yearStr = parsedUrl.searchParams.get('year') || String(hoy.getFullYear());
            const monthStr = String(hoy.getMonth() + 1).padStart(2, '0');

            const ingRow = db.prepare("SELECT COALESCE(SUM(monto), 0) as total FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pagado' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))").get(yearStr, Number(yearStr));
            const totalIngresos = ingRow ? ingRow.total : 0;

            const egrRow = db.prepare("SELECT COALESCE(SUM(monto), 0) as total FROM movimientos WHERE tipo = 'Egreso' AND estado = 'Pagado' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))").get(yearStr, Number(yearStr));
            const totalEgresos = egrRow ? egrRow.total : 0;

            const saldoActual = totalIngresos - totalEgresos;

            const deudasRow = db.prepare("SELECT COALESCE(SUM(monto), 0) as total FROM movimientos WHERE tipo = 'Ingreso' AND estado = 'Pendiente' AND rol = 'Estudiante' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))").get(yearStr, Number(yearStr));
            const totalDeudas = deudasRow ? deudasRow.total : 0;

            const estMetrics = db.prepare(`
                SELECT 
                    COUNT(CASE WHEN monto_abonado > 0 AND estado = 'Pendiente' THEN 1 END) as faltan_completar,
                    COUNT(CASE WHEN (monto_abonado = 0 OR monto_abonado IS NULL) AND estado = 'Pendiente' THEN 1 END) as deben_todo,
                    COALESCE(SUM(CASE WHEN monto_abonado > 0 AND estado = 'Pendiente' THEN monto_abonado ELSE 0 END), 0) as total_ya_abonado
                FROM movimientos WHERE rol = 'Estudiante' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
            `).get(yearStr, Number(yearStr));

            const totalEstRow = (yearStr === '2026')
                ? db.prepare("SELECT COUNT(*) as c FROM estudiantes").get()
                : db.prepare("SELECT COUNT(*) as c FROM movimientos WHERE (strftime('%Y', fecha) = ? OR anio = ?) AND rol = 'Estudiante' AND estado != 'Anulado'").get(yearStr, Number(yearStr));
            const totalAlumnos = totalEstRow ? totalEstRow.c : 0;

            const mesRow = db.prepare(`
                SELECT 
                    COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as ing,
                    COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as egr
                FROM movimientos 
                WHERE strftime('%Y', fecha) = ? AND strftime('%m', fecha) = ?
            `).get(yearStr, monthStr);

            const ingresosMes = mesRow ? mesRow.ing : 0;
            const egresosMes = mesRow ? mesRow.egr : 0;
            const saldoMes = ingresosMes - egresosMes;

            const mesesNombres = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];
            const mesesCompletos = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];
            const chartIngresos = [];
            const chartEgresos = [];
            const chartSaldos = [];
            const mesesDetalle = [];
            let saldoAcumulado = 0;

            for (let m = 1; m <= 12; m++) {
                const mStr = String(m).padStart(2, '0');
                const rowM = db.prepare(`
                    SELECT 
                        COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as ing,
                        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as egr,
                        COUNT(CASE WHEN estado = 'Pagado' THEN 1 END) as total_movs
                    FROM movimientos 
                    WHERE (strftime('%Y', fecha) = ? AND strftime('%m', fecha) = ?)
                       OR (? = '10' AND anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = ''))
                `).get(yearStr, mStr, mStr, Number(yearStr));

                const ingVal = rowM ? Math.round(rowM.ing * 100) / 100 : 0;
                const egrVal = rowM ? Math.round(rowM.egr * 100) / 100 : 0;
                const netoVal = Math.round((ingVal - egrVal) * 100) / 100;
                saldoAcumulado = Math.round((saldoAcumulado + netoVal) * 100) / 100;
                const totalMovs = rowM ? rowM.total_movs : 0;

                let estadoMes = 'Sin Movimiento';
                if (ingVal > 0 || egrVal > 0) {
                    if (netoVal > 0) estadoMes = 'Superávit';
                    else if (netoVal < 0) estadoMes = 'Déficit';
                    else estadoMes = 'Equilibrado';
                }

                let margenPct = '-';
                if (ingVal > 0) {
                    margenPct = ((netoVal / ingVal) * 100).toFixed(1) + '%';
                }

                chartIngresos.push(ingVal);
                chartEgresos.push(egrVal);
                chartSaldos.push(netoVal);

                mesesDetalle.push({
                    mes_num: m,
                    mes_str: mStr,
                    mes_corto: mesesNombres[m - 1],
                    mes_nombre: mesesCompletos[m - 1],
                    ingresos: ingVal,
                    egresos: egrVal,
                    neto: netoVal,
                    saldo_acumulado: saldoAcumulado,
                    margen: margenPct,
                    estado: estadoMes,
                    movimientos_count: totalMovs
                });
            }

            const docRow = db.prepare(`
                SELECT 
                    COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as egresos_doc,
                    COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as ingresos_doc
                FROM movimientos WHERE rol = 'Docente' AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
            `).get(yearStr, Number(yearStr));

            const salidasDoc = docRow ? docRow.egresos_doc : 0;
            const entradasDoc = docRow ? docRow.ingresos_doc : 0;

            const carrerasStats = db.prepare(`
                SELECT carrera, 
                       COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_ingreso,
                       COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_egreso,
                       COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pendiente' THEN monto ELSE 0 END), 0) as total_deuda
                FROM movimientos 
                WHERE carrera != '' AND carrera != 'General'
                  AND (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
                GROUP BY carrera
                ORDER BY total_ingreso DESC
            `).all(yearStr, Number(yearStr));

            const metodosRows = db.prepare(`
                SELECT COALESCE(metodo_pago, 'Efectivo') as metodo,
                       COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_ingreso,
                       COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado = 'Pagado' THEN monto ELSE 0 END), 0) as total_egreso,
                       COUNT(CASE WHEN estado = 'Pagado' THEN 1 END) as count
                FROM movimientos 
                WHERE (strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = '')))
                GROUP BY metodo_pago
            `).all(yearStr, Number(yearStr));

            let efectivoIng = 0, efectivoEgr = 0, efectivoCount = 0;
            let yapeIng = 0, yapeEgr = 0, yapeCount = 0;
            let bancoIng = 0, bancoEgr = 0, bancoCount = 0;

            metodosRows.forEach(r => {
                const met = (r.metodo || '').toLowerCase();
                if (met.includes('yape') || met.includes('plin') || met.includes('digital')) {
                    yapeIng += r.total_ingreso;
                    yapeEgr += r.total_egreso;
                    yapeCount += r.count;
                } else if (met.includes('transf') || met.includes('banc') || met.includes('depósito') || met.includes('deposito')) {
                    bancoIng += r.total_ingreso;
                    bancoEgr += r.total_egreso;
                    bancoCount += r.count;
                } else {
                    efectivoIng += r.total_ingreso;
                    efectivoEgr += r.total_egreso;
                    efectivoCount += r.count;
                }
            });

            const ultimosMovs = db.prepare(`
                SELECT id, fecha, tipo, estado, rol, nombre, carrera, concepto, monto, metodo_pago, comprobante, grupo
                FROM movimientos
                WHERE strftime('%Y', fecha) = ? OR (anio = ? AND (fecha = 'N/A' OR fecha IS NULL OR fecha = ''))
                ORDER BY id DESC
                LIMIT 6
            `).all(yearStr, Number(yearStr));

            sendJSON(res, {
                total_ingresos: Math.round(totalIngresos * 100) / 100,
                total_egresos: Math.round(totalEgresos * 100) / 100,
                saldo_actual: Math.round(saldoActual * 100) / 100,
                total_deudas: Math.round(totalDeudas * 100) / 100,
                ingresos_mes: Math.round(ingresosMes * 100) / 100,
                egresos_mes: Math.round(egresosMes * 100) / 100,
                saldo_mes: Math.round(saldoMes * 100) / 100,
                año_actual: Number(yearStr),
                estudiantes: {
                    total_alumnos: totalAlumnos,
                    faltan_completar: estMetrics ? estMetrics.faltan_completar : 0,
                    deben_todo: estMetrics ? estMetrics.deben_todo : 0,
                    total_ya_abonado: estMetrics ? Math.round(estMetrics.total_ya_abonado * 100) / 100 : 0,
                    saldo_restante: Math.round(totalDeudas * 100) / 100
                },
                docentes: {
                    total_salidas: Math.round(salidasDoc * 100) / 100,
                    total_entradas: Math.round(entradasDoc * 100) / 100,
                    balance: Math.round((entradasDoc - salidasDoc) * 100) / 100
                },
                desglose_metodos: {
                    efectivo: Math.round((efectivoIng - efectivoEgr) * 100) / 100,
                    efectivo_ing: Math.round(efectivoIng * 100) / 100,
                    efectivo_count: efectivoCount,
                    yape: Math.round((yapeIng - yapeEgr) * 100) / 100,
                    yape_ing: Math.round(yapeIng * 100) / 100,
                    yape_count: yapeCount,
                    banco: Math.round((bancoIng - bancoEgr) * 100) / 100,
                    banco_ing: Math.round(bancoIng * 100) / 100,
                    banco_count: bancoCount
                },
                ultimos_movimientos: ultimosMovs,
                chart: {
                    meses: mesesNombres,
                    ingresos: chartIngresos,
                    egresos: chartEgresos,
                    saldos: chartSaldos
                },
                meses_detalle: mesesDetalle,
                carreras: carrerasStats
            });
            return;
        }

        // -------------------------------------------------------------
        // 6. API: MOVIMIENTOS DE CAJA (GET, POST, DELETE)
        // -------------------------------------------------------------
        if (pathname === '/api/movimientos/proximo-comprobante' && method === 'GET') {
            const anioParam = parsedUrl.searchParams.get('anio');
            const infoProx = obtenerProximoCorrelativoAnio(anioParam);
            sendJSON(res, {
                ...infoProx,
                total_movimientos: db.prepare("SELECT count(*) as c FROM movimientos").get().c
            });
            return;
        }

        if (pathname === '/api/movimientos' && method === 'GET') {
            const tipo = parsedUrl.searchParams.get('tipo');
            const rol = parsedUrl.searchParams.get('rol');
            const carrera = parsedUrl.searchParams.get('carrera');
            const grupo = parsedUrl.searchParams.get('grupo');
            const encargado = parsedUrl.searchParams.get('encargado');
            const estado = parsedUrl.searchParams.get('estado');
            const anio = parsedUrl.searchParams.get('anio');
            const search = (parsedUrl.searchParams.get('search') || parsedUrl.searchParams.get('q') || '').toLowerCase();

            let query = "SELECT * FROM movimientos WHERE 1=1";
            const params = [];

            if (tipo) { query += " AND tipo = ?"; params.push(tipo); }
            if (rol) { query += " AND rol = ?"; params.push(rol); }
            if (carrera) { query += " AND carrera = ?"; params.push(carrera); }
            if (grupo) { query += " AND grupo = ?"; params.push(grupo); }
            if (encargado) { query += " AND encargado = ?"; params.push(encargado); }
            if (estado) { query += " AND estado = ?"; params.push(estado); }
            if (anio && anio !== 'TODOS') {
                query += " AND (anio = ? OR substr(fecha, 1, 4) = ?)";
                params.push(parseInt(anio, 10), String(anio));
            }
            if (search) {
                query += " AND (LOWER(nombre) LIKE ? OR LOWER(concepto) LIKE ? OR LOWER(comprobante) LIKE ? OR LOWER(notas) LIKE ?)";
                params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
            }

            query += " ORDER BY fecha DESC, id DESC";
            const rows = db.prepare(query).all(...params);
            sendJSON(res, rows);
            return;
        }

        if (pathname === '/api/movimientos' && method === 'POST') {
            const data = await parseBody(req);
            const hoyStr = new Date().toISOString().split('T')[0];
            const fecha = data.fecha || hoyStr;
            const tipo = (data.tipo === 'Egreso') ? 'Egreso' : 'Ingreso';
            const estado = data.estado || 'Pagado';
            const rol = data.rol || 'Estudiante';
            const nombre = (data.nombre || '').trim();
            if (!nombre) {
                sendJSON(res, { error: "El nombre de la persona o beneficiario es obligatorio" }, 400);
                return;
            }
            const monto = parseFloat(data.monto || 0);
            if (isNaN(monto) || (monto <= 0 && estado !== 'Anulado')) {
                sendJSON(res, { error: "El monto de la operación debe ser un valor mayor a cero (S/. 0.00 reservado para anulados)" }, 400);
                return;
            }
            const carrera = (data.carrera || '').trim();
            const grupo = (data.grupo || 'General').trim();
            const encargado = (data.encargado || (rol === 'Docente' ? nombre : 'General')).trim();
            const concepto = (data.concepto || '').trim();
            const montoTotal = parseFloat(data.monto_total || monto || 0);
            const montoAbonado = parseFloat(data.monto_abonado || 0);
            const metodo = data.metodo_pago || 'Efectivo';
            const vencimiento = data.fecha_vencimiento || '';
            let comprobante = (data.comprobante || '').trim();
            if (comprobante && /^\d+$/.test(comprobante)) comprobante = comprobante.padStart(7, '0');
            const notas = data.notas || '';
            let dni = (data.dni || '').trim();
            let turno = (data.turno || '').trim();
            let telefono = (data.telefono || data.celular || '').trim();
            const cfgAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
            const anioMov = data.anio ? parseInt(data.anio, 10) : (parseInt(fecha.slice(0, 4), 10) || parseInt(cfgAnio ? cfgAnio.valor : '2026', 10) || 2026);
            const infoProx = obtenerProximoCorrelativoAnio(anioMov);
            const nextNro = infoProx.siguiente_numero;
            if (!comprobante && tipo === 'Ingreso') {
                comprobante = infoProx.proximo_comprobante;
            }

            if (rol === 'Docente' && nombre) {
                const exist = db.prepare("SELECT id FROM docentes WHERE LOWER(nombre) = LOWER(?)").get(nombre);
                if (!exist) {
                    db.prepare("INSERT INTO docentes (nombre, carrera) VALUES (?, ?)").run(nombre, carrera);
                }
            }

            let estudianteId = null;
            if (rol === 'Estudiante' && nombre) {
                const esNuevoExplicito = data.modo_estudiante === 'nuevo';
                let exist = null;
                if (esNuevoExplicito) {
                    const dniClean = (dni || '').trim();
                    if (dniClean && dniClean.length >= 6) {
                        exist = db.prepare("SELECT * FROM estudiantes WHERE TRIM(COALESCE(dni, '')) = ? LIMIT 1").get(dniClean);
                    }
                } else {
                    exist = buscarEstudianteExistente(nombre, dni);
                }

                if (exist) {
                    estudianteId = exist.id;
                    if (!dni && exist.dni) dni = exist.dni;
                    if (!turno && exist.turno) turno = exist.turno;
                    if (!telefono && exist.telefono) telefono = exist.telefono;
                    db.prepare(`
                        UPDATE estudiantes 
                        SET dni = COALESCE(NULLIF(?, ''), dni),
                            turno = COALESCE(NULLIF(?, ''), turno),
                            telefono = COALESCE(NULLIF(?, ''), telefono),
                            carrera = CASE WHEN carrera IS NULL OR carrera = '' OR carrera = 'Sin Asignar (Pendiente)' THEN ? ELSE carrera END,
                            grupo = CASE WHEN grupo IS NULL OR grupo = '' OR grupo = 'General' THEN ? ELSE grupo END,
                            notas = CASE WHEN ? != '' THEN ? ELSE notas END
                        WHERE id = ?
                    `).run(dni || '', turno || '', telefono || '', carrera, grupo, notas, notas, exist.id);
                } else {
                    const baseCod = `EST-${String(comprobante || nextNro).replace(/\D/g, '').padStart(6, '0')}`;
                    const codTaken = db.prepare("SELECT id FROM estudiantes WHERE codigo = ?").get(baseCod);
                    const cod = codTaken ? `EST-${anioMov}-${String(nextNro).padStart(3, '0')}-${Date.now().toString().slice(-3)}` : baseCod;
                    const resEst = db.prepare("INSERT INTO estudiantes (codigo, nombre, carrera, grupo, dni, turno, telefono, notas) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(cod, nombre, carrera, grupo, dni, turno, telefono, notas || '');
                    estudianteId = Number(resEst.lastInsertRowid);
                }
            }

            const stmt = db.prepare(`
                INSERT INTO movimientos (fecha, tipo, estado, rol, nombre, carrera, grupo, encargado, concepto, monto, monto_total, monto_abonado, metodo_pago, fecha_vencimiento, comprobante, notas, dni, turno, anio)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            const info = stmt.run(fecha, tipo, estado, rol, nombre, carrera, grupo, encargado, concepto, monto, montoTotal, montoAbonado, metodo, vencimiento, comprobante, notas, dni, turno, anioMov);
            const newId = Number(info.lastInsertRowid);

            // Actualizar deuda_id si proviene de cobranza de cuota
            if (data.deuda_id) {
                const deudaId = parseInt(data.deuda_id, 10);
                const dRecord = db.prepare("SELECT * FROM deudas_estudiantes WHERE id = ?").get(deudaId);
                if (dRecord) {
                    const nuevoPendiente = Math.max(0, dRecord.monto_pendiente - monto);
                    const nuevoAbonado = dRecord.monto_abonado + monto;
                    const nuevoEstado = nuevoPendiente <= 0 ? 'Pagado' : 'Pendiente';
                    db.prepare("UPDATE deudas_estudiantes SET monto_pendiente = ?, monto_abonado = ?, estado = ? WHERE id = ?").run(nuevoPendiente, nuevoAbonado, nuevoEstado, deudaId);
                }
            }

            // Actualizar libro Excel en disco inmediatamente y generar respaldo seguro
            const excelPathWritten = guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Auto_Mov_' + newId);

            sendJSON(res, { 
                success: true, 
                id: newId, 
                comprobante: comprobante, 
                fecha: fecha, 
                monto: monto, 
                nombre: nombre, 
                estudiante_guardado: true,
                estudiante_id: estudianteId,
                anio: anioMov,
                excel_sincronizado: Boolean(excelPathWritten),
                message: "Movimiento y datos guardados con éxito en la base de datos y sincronizados en Excel" 
            });
            return;
        }

        if (pathname.startsWith('/api/movimientos/') && method === 'DELETE') {
            const movId = parseInt(pathname.split('/')[3], 10);
            if (isNaN(movId) || movId <= 0) {
                sendJSON(res, { error: "ID de movimiento inválido" }, 400);
                return;
            }
            const mov = db.prepare("SELECT id FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { error: "Movimiento no encontrado" }, 404);
                return;
            }
            db.prepare("DELETE FROM movimientos WHERE id = ?").run(movId);
            db.prepare("DELETE FROM abonos WHERE movimiento_id = ?").run(movId);
            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Movimiento eliminado y Excel actualizado" });
            return;
        }

        // -------------------------------------------------------------
        // ACTUALIZAR NOTAS DE UN MOVIMIENTO/RECIBO DIRECTAMENTE DESDE FACTURA
        // -------------------------------------------------------------
        if (pathname.startsWith('/api/movimientos/') && pathname.endsWith('/notas') && (method === 'POST' || method === 'PUT')) {
            const movId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            const notas = (data.notas !== undefined ? data.notas : '').trim();

            const mov = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { success: false, error: "Comprobante / Movimiento no encontrado" }, 404);
                return;
            }

            db.prepare("UPDATE movimientos SET notas = ? WHERE id = ?").run(notas, movId);
            guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Auto_Nota_Mov_' + movId);
            sendJSON(res, { success: true, message: "Notas guardadas exitosamente y sincronizadas en Excel", id: movId, notas });
            return;
        }

        // -------------------------------------------------------------
        // ACTUALIZAR NOTAS DE UN ESTUDIANTE DIRECTAMENTE DESDE FACTURA
        // -------------------------------------------------------------
        if (pathname.startsWith('/api/estudiantes/') && pathname.endsWith('/notas') && (method === 'POST' || method === 'PUT')) {
            const estId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            const notas = (data.notas !== undefined ? data.notas : '').trim();

            const est = db.prepare("SELECT * FROM estudiantes WHERE id = ?").get(estId);
            if (!est) {
                sendJSON(res, { success: false, error: "Estudiante no encontrado" }, 404);
                return;
            }

            db.prepare("UPDATE estudiantes SET notas = ? WHERE id = ?").run(notas, estId);
            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Notas de estudiante guardadas", id: estId, notas });
            return;
        }

        
        // =============================================================
        // 6.2 API: RECIBO OFICIAL EN EXCEL (.xlsx)
        // =============================================================
        if (pathname.startsWith('/api/movimientos/') && pathname.endsWith('/recibo-excel') && method === 'GET') {
            const movId = parseInt(pathname.split('/')[3], 10);
            let mov = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { error: "Recibo no encontrado" }, 404);
                return;
            }

            // Lookup additional student info if available
            const est = db.prepare("SELECT * FROM estudiantes WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?))").get(mov.nombre);
            if (est) {
                mov.dni = mov.dni || est.dni || est.codigo;
                mov.telefono = mov.telefono || est.telefono;
                mov.carrera = mov.carrera || est.carrera;
                mov.turno = mov.turno || est.turno;
            }

            const wb = generarReciboExcelOficial(mov);
            const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
            
            const nroLimpio = mov.comprobante ? String(mov.comprobante).replace(/\D/g, '') : String(mov.id);
            const nombreLimpio = (mov.nombre || 'Comprobante').replace(/[^a-zA-Z0-9]/g, '_');
            const fileName = `Recibo_${nroLimpio}_${nombreLimpio}.xlsx`;

            res.writeHead(200, {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': `attachment; filename="${fileName}"`,
                'Content-Length': buf.length
            });
            res.end(buf);
            return;
        }

        // =============================================================
        // 6.3 API: CALENDARIZACIÓN DE INGRESOS Y NUEVOS ESTUDIANTES POR DÍA
        // =============================================================
        if (pathname === '/api/estudiantes/calendarizacion' && method === 'GET') {
            // Agrupar movimientos de ingreso por fecha válida ISO (excluyendo 'N/A' para no romper mini-calendario)
            const resumenPorDia = db.prepare(`
                SELECT 
                    fecha,
                    COUNT(DISTINCT nombre) as total_estudiantes,
                    COUNT(*) as total_recibos,
                    SUM(monto) as total_monto
                FROM movimientos
                WHERE LOWER(tipo) = 'ingreso'
                  AND fecha IS NOT NULL
                  AND fecha != ''
                  AND UPPER(TRIM(fecha)) != 'N/A'
                  AND fecha LIKE '____-__-__'
                GROUP BY fecha
                ORDER BY fecha DESC
            `).all();

            // Para cada día, traer los detalles de los recibos y estudiantes
            const stmtDetalle = db.prepare(`
                SELECT id, comprobante, nombre, dni, carrera, turno, monto, fecha, concepto, notas
                FROM movimientos
                WHERE LOWER(tipo) = 'ingreso' AND fecha = ?
                ORDER BY id DESC
            `);

            const resultado = resumenPorDia.map(r => {
                const detalles = stmtDetalle.all(r.fecha);
                return {
                    fecha: r.fecha,
                    total_estudiantes: r.total_estudiantes,
                    total_recibos: r.total_recibos,
                    total_monto: r.total_monto,
                    recibos: detalles
                };
            });

            sendJSON(res, {
                success: true,
                dias_registrados: resultado.length,
                calendarizacion: resultado
            });
            return;
        }

        // =============================================================
        // 6.4 API: REGISTRAR NUEVO ESTUDIANTE Y EMITIR SU RECIBO HOY CON FECHA
        // =============================================================
        if (pathname === '/api/estudiantes/nuevo-con-recibo' && method === 'POST') {
            const data = await parseBody(req);
            const { nombre, dni, telefono, carrera, turno, grupo, monto, fecha, notas, concepto } = data;

            if (!nombre || !nombre.trim()) {
                sendJSON(res, { error: "El nombre del estudiante es obligatorio" }, 400);
                return;
            }

            const nombreTrim = nombre.trim();
            const fechaEmision = (fecha && fecha.trim()) ? fecha.trim() : new Date().toISOString().split('T')[0];
            const montoNum = parseFloat(monto) || 150;
            const carreraFinal = carrera || 'Corte y Ensamblaje';
            const turnoFinal = turno || 'Tarde';
            const grupoFinal = grupo || (carreraFinal + ' - Turno ' + turnoFinal);
            const notasFinal = (notas || '').trim();

            const anioRecibo = parseInt(fechaEmision.slice(0, 4), 10) || 2026;
            const infoProx = obtenerProximoCorrelativoAnio(anioRecibo);
            const nextNro = infoProx.siguiente_numero;
            const correlativoStr = infoProx.proximo_comprobante;

            // 2. Insertar o actualizar estudiante en tabla 'estudiantes' (por DNI o nombre)
            let estExistente = buscarEstudianteExistente(nombreTrim, dni);
            let estId = null;

            if (!estExistente) {
                const infoEst = db.prepare(`
                    INSERT INTO estudiantes (codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas)
                    VALUES (?, ?, ?, 'I', '', ?, 'ACTIVO', ?, ?, ?, ?)
                `).run(dni || correlativoStr, nombreTrim, carreraFinal, telefono || '', grupoFinal, dni || '', turnoFinal, notasFinal);
                estId = infoEst.lastInsertRowid;
            } else {
                estId = estExistente.id;
                db.prepare(`
                    UPDATE estudiantes 
                    SET dni = COALESCE(NULLIF(?, ''), dni),
                        telefono = COALESCE(NULLIF(?, ''), telefono),
                        carrera = ?, turno = ?, grupo = ?,
                        notas = CASE WHEN ? != '' THEN ? ELSE notas END
                    WHERE id = ?
                `).run(dni || '', telefono || '', carreraFinal, turnoFinal, grupoFinal, notasFinal, notasFinal, estId);
            }

            // 3. Insertar movimiento de ingreso en 'movimientos'
            const encargadoDocente = (data.docente || data.encargado || '').trim();
            const infoMov = db.prepare(`
                INSERT INTO movimientos (fecha, tipo, estado, rol, nombre, carrera, concepto, monto, monto_total, monto_abonado, metodo_pago, comprobante, notas, grupo, dni, turno, encargado, anio)
                VALUES (?, 'Ingreso', 'Pagado', 'Estudiante', ?, ?, ?, ?, ?, ?, 'Efectivo', ?, ?, ?, ?, ?, ?, ?)
            `).run(
                fechaEmision,
                nombreTrim,
                carreraFinal,
                concepto || 'Aporte por Mantenimiento Módulo 1',
                montoNum,
                montoNum,
                montoNum,
                correlativoStr,
                notasFinal,
                grupoFinal,
                dni || '',
                turnoFinal,
                encargadoDocente || 'General',
                anioRecibo
            );

            const movId = infoMov.lastInsertRowid;

            // 4. Sincronizar Excel y generar respaldo
            guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Auto_Nuevo_Estudiante_' + correlativoStr);

            sendJSON(res, {
                success: true,
                mensaje: `Estudiante ${nombreTrim} registrado y recibo N° ${correlativoStr} emitido con éxito con fecha ${fechaEmision}.`,
                estudiante_id: estId,
                movimiento_id: movId,
                comprobante: correlativoStr,
                fecha: fechaEmision
            });
            return;
        }

        // =============================================================
        // 6.5 API: ACTUALIZAR FECHA DE EMISIÓN DE UN RECIBO
        // =============================================================
        if (pathname.startsWith('/api/movimientos/') && pathname.endsWith('/fecha') && (method === 'PUT' || method === 'POST')) {
            const movId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            const nuevaFecha = (data.fecha || '').trim();

            if (!nuevaFecha) {
                sendJSON(res, { error: "La fecha es requerida (formato YYYY-MM-DD)" }, 400);
                return;
            }

            const mov = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { error: "Recibo no encontrado" }, 404);
                return;
            }

            db.prepare("UPDATE movimientos SET fecha = ? WHERE id = ?").run(nuevaFecha, movId);
            guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Auto_Fecha_Mov_' + (mov.comprobante || movId));

            sendJSON(res, {
                success: true,
                mensaje: `Fecha del recibo N° ${mov.comprobante} actualizada a ${nuevaFecha}.`,
                fecha: nuevaFecha
            });
            return;
        }

        // -------------------------------------------------------------
        // 6.1 API: SECCIONES Y CLASES POR GRUPO Y ENCARGADOS
        // -------------------------------------------------------------
        if (pathname === '/api/grupos' && method === 'GET') {
            const carrera = parsedUrl.searchParams.get('carrera');
            const turno = parsedUrl.searchParams.get('turno');
            let q = `
                SELECT 
                    g.id, g.nombre, g.carrera, g.encargado, g.turno, g.horario, g.aula_taller, g.descripcion,
                    (SELECT COUNT(*) FROM estudiantes e WHERE e.grupo = g.nombre) as total_alumnos,
                    (SELECT COALESCE(SUM(m.monto), 0) FROM movimientos m WHERE m.grupo = g.nombre AND m.tipo = 'Ingreso' AND m.estado = 'Pagado') as total_ingresos,
                    (SELECT COALESCE(SUM(m.monto), 0) FROM movimientos m WHERE m.grupo = g.nombre AND m.tipo = 'Egreso' AND m.estado = 'Pagado') as total_egresos,
                    (SELECT COALESCE(SUM(m.monto), 0) FROM movimientos m WHERE m.grupo = g.nombre AND m.tipo = 'Ingreso' AND m.estado = 'Pendiente') as total_deudas
                FROM grupos g
                WHERE 1=1
            `;
            const params = [];
            if (carrera) { q += " AND g.carrera = ?"; params.push(carrera); }
            if (turno) { q += " AND g.turno = ?"; params.push(turno); }
            q += " ORDER BY g.carrera ASC, g.nombre ASC";

            const rows = db.prepare(q).all(...params);
            const grupos = rows.map(r => ({
                ...r,
                total_ingresos: Math.round(r.total_ingresos * 100) / 100,
                total_egresos: Math.round(r.total_egresos * 100) / 100,
                balance_neto: Math.round((r.total_ingresos - r.total_egresos) * 100) / 100,
                total_deudas: Math.round(r.total_deudas * 100) / 100
            }));
            sendJSON(res, grupos);
            return;
        }

        if (pathname === '/api/grupos' && method === 'POST') {
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            const carrera = (data.carrera || 'General').trim();
            const encargado = (data.encargado || 'Por Asignar').trim();
            const turno = data.turno || 'Mañana';
            const horario = (data.horario || '').trim();
            const aula = (data.aula_taller || '').trim();
            const desc = (data.descripcion || '').trim();

            if (!nombre) {
                sendJSON(res, { error: "El nombre del grupo o sección es obligatorio" }, 400);
                return;
            }

            try {
                const stmt = db.prepare(`
                    INSERT INTO grupos (nombre, carrera, encargado, turno, horario, aula_taller, descripcion)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `);
                const info = stmt.run(nombre, carrera, encargado, turno, horario, aula, desc);
                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Nuevo_Grupo_' + info.lastInsertRowid);
                sendJSON(res, { success: true, id: Number(info.lastInsertRowid), message: "Grupo y sección registrados exitosamente" });
            } catch (err) {
                sendJSON(res, { error: "Ya existe un grupo con este nombre o hubo un error al guardar" }, 400);
            }
            return;
        }

        // Modificar Sección / Grupo, Turno y Docente Encargado
        if (((pathname.match(/^\/api\/grupos\/(\d+)$/) && (method === 'PUT' || method === 'POST')) ||
             (pathname.match(/^\/api\/grupos\/(\d+)\/editar$/) && method === 'POST') ||
             (pathname.match(/^\/api\/grupos\/(\d+)\/encargado$/) && method === 'POST'))) {
            const grupoId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            
            try {
                const oldGrupo = db.prepare("SELECT * FROM grupos WHERE id = ?").get(grupoId);
                if (!oldGrupo) {
                    sendJSON(res, { error: "Sección no encontrada" }, 404);
                    return;
                }

                const nombre = (data.nombre !== undefined ? String(data.nombre) : oldGrupo.nombre).trim();
                const carrera = (data.carrera !== undefined ? String(data.carrera) : oldGrupo.carrera).trim();
                const encargado = (data.encargado !== undefined ? String(data.encargado) : oldGrupo.encargado).trim();
                const turno = (data.turno !== undefined ? String(data.turno) : oldGrupo.turno).trim();
                const horario = (data.horario !== undefined ? String(data.horario) : oldGrupo.horario || '').trim();
                const aula = (data.aula_taller !== undefined ? String(data.aula_taller) : oldGrupo.aula_taller || '').trim();
                const desc = (data.descripcion !== undefined ? String(data.descripcion) : oldGrupo.descripcion || '').trim();

                if (!nombre) {
                    sendJSON(res, { error: "El nombre del grupo o sección es obligatorio" }, 400);
                    return;
                }

                db.prepare(`
                    UPDATE grupos 
                    SET nombre = ?, carrera = ?, encargado = ?, turno = ?, horario = ?, aula_taller = ?, descripcion = ?
                    WHERE id = ?
                `).run(nombre, carrera, encargado, turno, horario, aula, desc, grupoId);

                // Si cambió el encargado, actualizar en los movimientos de ese grupo
                if (encargado && oldGrupo.encargado !== encargado) {
                    db.prepare("UPDATE movimientos SET encargado = ? WHERE grupo = ?").run(encargado, nombre);
                }

                // Si cambió el nombre del grupo, mantener la integridad en estudiantes y movimientos
                if (oldGrupo.nombre !== nombre) {
                    db.prepare("UPDATE estudiantes SET grupo = ? WHERE grupo = ?").run(nombre, oldGrupo.nombre);
                    db.prepare("UPDATE movimientos SET grupo = ? WHERE grupo = ?").run(nombre, oldGrupo.nombre);
                }

                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Docente_Grupo_' + grupoId);

                sendJSON(res, { 
                    success: true, 
                    message: `Docente encargado de "${nombre}" actualizado a "${encargado}" exitosamente`,
                    grupo: { id: grupoId, nombre, carrera, encargado, turno }
                });
            } catch (err) {
                sendJSON(res, { error: "Error al actualizar sección: " + err.message }, 500);
            }
            return;
        }

        // Papelera / Respaldo de Secciones Eliminadas
        if (pathname === '/api/grupos/papelera' && method === 'GET') {
            try {
                const rows = db.prepare("SELECT * FROM secciones_eliminadas ORDER BY eliminado_en DESC, id DESC").all();
                const items = rows.map(r => {
                    let estIds = [];
                    try { estIds = JSON.parse(r.estudiantes_ids || '[]'); } catch(e) {}
                    return {
                        ...r,
                        cantidad_estudiantes: Array.isArray(estIds) ? estIds.length : 0
                    };
                });
                sendJSON(res, items);
            } catch (err) {
                sendJSON(res, { error: err.message }, 500);
            }
            return;
        }

        if (pathname.match(/^\/api\/grupos\/papelera\/(\d+)\/recuperar$/) && method === 'POST') {
            const trashId = parseInt(pathname.split('/')[4], 10);
            const item = db.prepare("SELECT * FROM secciones_eliminadas WHERE id = ?").get(trashId);
            if (!item) {
                sendJSON(res, { error: "Respaldo de sección no encontrado" }, 404);
                return;
            }
            try {
                let nombreRestaurar = item.nombre;
                const yaExiste = db.prepare("SELECT id FROM grupos WHERE LOWER(nombre) = LOWER(?)").get(nombreRestaurar);
                if (yaExiste) {
                    nombreRestaurar = `${item.nombre} (Recuperada)`;
                }
                const info = db.prepare(`
                    INSERT INTO grupos (nombre, carrera, encargado, turno, horario, aula_taller, descripcion)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `).run(nombreRestaurar, item.carrera || 'General', item.encargado || 'Por Asignar', item.turno || 'Mañana', item.horario || '', item.aula_taller || '', item.descripcion || '');

                let estIds = [];
                try { estIds = JSON.parse(item.estudiantes_ids || '[]'); } catch(e) {}
                if (Array.isArray(estIds) && estIds.length > 0) {
                    const updEst = db.prepare("UPDATE estudiantes SET grupo = ? WHERE id = ? AND (grupo = 'General' OR grupo IS NULL OR grupo = '')");
                    for (const eid of estIds) {
                        updEst.run(nombreRestaurar, eid);
                    }
                }

                db.prepare("DELETE FROM secciones_eliminadas WHERE id = ?").run(trashId);
                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Recuperado_Grupo_' + info.lastInsertRowid);
                sendJSON(res, {
                    success: true,
                    id: Number(info.lastInsertRowid),
                    message: `Sección "${nombreRestaurar}" recuperada con éxito${estIds.length ? ` (${estIds.length} estudiantes vinculados)` : ''}.`
                });
            } catch (err) {
                sendJSON(res, { error: "No se pudo recuperar la sección: " + err.message }, 500);
            }
            return;
        }

        if (pathname.match(/^\/api\/grupos\/papelera\/(\d+)$/) && method === 'DELETE') {
            const trashId = parseInt(pathname.split('/')[4], 10);
            const item = db.prepare("SELECT * FROM secciones_eliminadas WHERE id = ?").get(trashId);
            if (!item) {
                sendJSON(res, { error: "Respaldo de sección no encontrado" }, 404);
                return;
            }
            db.prepare("DELETE FROM secciones_eliminadas WHERE id = ?").run(trashId);
            sendJSON(res, { success: true, message: `Sección "${item.nombre}" eliminada permanentemente.` });
            return;
        }

        if (pathname.startsWith('/api/grupos/') && method === 'DELETE') {
            const grupoId = parseInt(pathname.split('/')[3], 10);
            const grupo = db.prepare("SELECT * FROM grupos WHERE id = ?").get(grupoId);
            if (grupo) {
                const estIds = db.prepare("SELECT id FROM estudiantes WHERE grupo = ?").all(grupo.nombre).map(e => e.id);
                db.prepare(`
                    INSERT INTO secciones_eliminadas (grupo_id_original, nombre, carrera, encargado, turno, horario, aula_taller, descripcion, estudiantes_ids)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(grupo.id, grupo.nombre, grupo.carrera || '', grupo.encargado || '', grupo.turno || '', grupo.horario || '', grupo.aula_taller || '', grupo.descripcion || '', JSON.stringify(estIds));

                db.prepare("UPDATE estudiantes SET grupo = 'General' WHERE grupo = ?").run(grupo.nombre);
                db.prepare("DELETE FROM grupos WHERE id = ?").run(grupoId);
                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Eliminado_Grupo_' + grupoId);
                sendJSON(res, { success: true, message: `Sección "${grupo.nombre}" movida al respaldo (puedes recuperarla o eliminarla para siempre).` });
            } else {
                sendJSON(res, { error: "Grupo no encontrado" }, 404);
            }
            return;
        }

        if (pathname.match(/^\/api\/grupos\/(\d+)\/detalle$/) && method === 'GET') {
            const grupoId = parseInt(pathname.split('/')[3], 10);
            const grupo = db.prepare("SELECT * FROM grupos WHERE id = ?").get(grupoId);
            if (!grupo) {
                sendJSON(res, { error: "Grupo no encontrado" }, 404);
                return;
            }
            const estudiantes = db.prepare("SELECT * FROM estudiantes WHERE grupo = ? ORDER BY nombre ASC").all(grupo.nombre);
            const movimientos = db.prepare("SELECT * FROM movimientos WHERE grupo = ? ORDER BY fecha DESC, id DESC").all(grupo.nombre);

            let totalIng = 0;
            let totalEgr = 0;
            let totalDeu = 0;
            for (const m of movimientos) {
                if (m.tipo === 'Ingreso' && m.estado === 'Pagado') totalIng += m.monto;
                if (m.tipo === 'Egreso' && m.estado === 'Pagado') totalEgr += m.monto;
                if (m.tipo === 'Ingreso' && m.estado === 'Pendiente') totalDeu += m.monto;
            }

            sendJSON(res, {
                grupo,
                estudiantes,
                movimientos,
                total_ingresos: Math.round(totalIng * 100) / 100,
                total_egresos: Math.round(totalEgr * 100) / 100,
                balance_neto: Math.round((totalIng - totalEgr) * 100) / 100,
                total_deudas: Math.round(totalDeu * 100) / 100
            });
            return;
        }

        // -------------------------------------------------------------
        // 7. API: PLANTILLA DE ESTUDIANTES (DEBEN Y FALTAN COMPLETAR)
        // -------------------------------------------------------------
        if (pathname === '/api/estudiantes' && method === 'GET') {
            const carrera = parsedUrl.searchParams.get('carrera');
            const estadoFiltro = parsedUrl.searchParams.get('estado');
            const search = (parsedUrl.searchParams.get('search') || parsedUrl.searchParams.get('q') || '').toLowerCase();

            let qEst = "SELECT * FROM estudiantes WHERE 1=1";
            const pEst = [];
            if (carrera === 'sin_asignar' || carrera === 'Sin Asignar' || carrera === 'Pendiente') {
                qEst += " AND (carrera IS NULL OR carrera = '' OR carrera = 'Sin Asignar' OR carrera LIKE '%Pendiente%')";
            } else if (carrera) {
                qEst += " AND carrera = ?";
                pEst.push(carrera);
            }
            if (search) {
                qEst += " AND (LOWER(nombre) LIKE ? OR LOWER(codigo) LIKE ? OR LOWER(COALESCE(dni, '')) LIKE ? OR LOWER(COALESCE(telefono, '')) LIKE ?)";
                pEst.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
            }
            qEst += " ORDER BY nombre ASC";

            const estudiantes = db.prepare(qEst).all(...pEst);
            const resultados = [];

            // Optimización de alto rendimiento: Precarga masiva en memoria O(1) por DNI y Nombre
            const todosMovs = db.prepare(`
                SELECT id, fecha, tipo, estado, concepto, monto, monto_total, monto_abonado, 
                       metodo_pago, fecha_vencimiento, comprobante, notas, dni, carrera, turno,
                       julianday(fecha_vencimiento) - julianday(date('now')) as dias_restantes,
                       LOWER(TRIM(nombre)) as nom_est,
                       TRIM(COALESCE(dni, '')) as dni_est
                FROM movimientos
                WHERE rol = 'Estudiante'
                ORDER BY id DESC
            `).all();

            const movsPorAlumno = new Map();
            const movsPorDni = new Map();
            for (const m of todosMovs) {
                if (!movsPorAlumno.has(m.nom_est)) movsPorAlumno.set(m.nom_est, []);
                movsPorAlumno.get(m.nom_est).push(m);
                if (m.dni_est && m.dni_est.length >= 6) {
                    if (!movsPorDni.has(m.dni_est)) movsPorDni.set(m.dni_est, []);
                    movsPorDni.get(m.dni_est).push(m);
                }
            }

            const abonosPorMov = new Map();
            try {
                const abonosList = db.prepare("SELECT movimiento_id, fecha, monto, comprobante FROM abonos").all();
                for (const ab of abonosList) {
                    if (!abonosPorMov.has(ab.movimiento_id)) abonosPorMov.set(ab.movimiento_id, []);
                    abonosPorMov.get(ab.movimiento_id).push(ab);
                }
            } catch (e) {}

            const countPorNombre = new Map();
            const countPorDni = new Map();
            for (const e of estudiantes) {
                const nk = (e.nombre || '').toLowerCase().trim();
                countPorNombre.set(nk, (countPorNombre.get(nk) || 0) + 1);
                const dk = (e.dni || '').trim();
                if (dk.length >= 6) countPorDni.set(dk, (countPorDni.get(dk) || 0) + 1);
            }

            for (const est of estudiantes) {
                const seenMovIds = new Set();
                const allMatchedMovs = [];
                const dniEstClean = (est.dni || '').trim();
                if (dniEstClean && dniEstClean.length >= 6 && movsPorDni.has(dniEstClean)) {
                    for (const m of movsPorDni.get(dniEstClean)) {
                        if (!seenMovIds.has(m.id)) { seenMovIds.add(m.id); allMatchedMovs.push(m); }
                    }
                }
                const byNomList = movsPorAlumno.get((est.nombre || '').toLowerCase().trim()) || [];
                for (const m of byNomList) {
                    if (!seenMovIds.has(m.id)) { seenMovIds.add(m.id); allMatchedMovs.push(m); }
                }
                allMatchedMovs.sort((a, b) => b.id - a.id);

                // Si el estudiante tiene múltiples filas en la tabla estudiantes (nombre o DNI repetido en Excel),
                // vincular cada fila estrictamente con su boleta correspondiente para evitar duplicar montos.
                const nomKey = (est.nombre || '').toLowerCase().trim();
                const matchCod = String(est.codigo || '').match(/^EST-0*(\d+)$/i);
                const compExacto = matchCod ? matchCod[1].padStart(7, '0') : null;
                const tieneMultiplesFilasEnEstudiantes = (countPorNombre.get(nomKey) || 0) > 1 || (dniEstClean.length >= 6 && (countPorDni.get(dniEstClean) || 0) > 1);
                let movs = allMatchedMovs;
                if (tieneMultiplesFilasEnEstudiantes && compExacto) {
                    const exacto = allMatchedMovs.filter(m => String(m.comprobante || '').replace(/\D/g, '').padStart(7, '0') === compExacto);
                    if (exacto.length > 0) movs = exacto;
                }

                // Contar TODAS las boletas pagadas de esta persona para reflejar cuántas veces ha sacado boleta (Continuantes)
                const allPaidPersonaMovs = allMatchedMovs.filter(m => m.tipo === 'Ingreso' && m.estado === 'Pagado');
                const vecesSacadoBoleta = Math.max(allPaidPersonaMovs.length, (countPorNombre.get(nomKey) || 0), (dniEstClean.length >= 6 ? (countPorDni.get(dniEstClean) || 0) : 0));
                const listaRecibos = allPaidPersonaMovs.map(m => ({
                    id: m.id,
                    comprobante: m.comprobante,
                    fecha: m.fecha,
                    concepto: m.concepto,
                    monto: m.monto,
                    carrera: m.carrera,
                    notas: m.notas
                }));

                let totalComprometido = 0;
                let totalPagado = 0;
                let saldoPendiente = 0;
                let tieneAbonosParciales = false;
                const conceptosPendientes = [];
                let diasMinimos = 999;
                let ultimoComprobante = null;
                let ultimaNotaRecibo = '';
                const pagosPorMes = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 };

                for (const m of movs) {
                    if (m.comprobante && !ultimoComprobante) {
                        ultimoComprobante = m.comprobante;
                    }
                    if (m.notas && !ultimaNotaRecibo) {
                        ultimaNotaRecibo = m.notas;
                    }
                    const mTotal = m.monto_total || m.monto;
                    const mAbonado = m.monto_abonado || 0;

                    if (m.estado === 'Pendiente') {
                        totalComprometido += mTotal;
                        totalPagado += mAbonado;
                        saldoPendiente += m.monto;

                        if (mAbonado > 0) tieneAbonosParciales = true;

                        // Registrar pagos parciales / abonos en su mes correspondiente
                        if (mAbonado > 0) {
                            try {
                                const abonosList = abonosPorMov.get(m.id) || [];
                                if (abonosList.length > 0) {
                                    for (const ab of abonosList) {
                                        if (ab.fecha) {
                                            const fP = ab.fecha.split('-');
                                            if (fP.length >= 2) {
                                                const mAb = parseInt(fP[1], 10);
                                                if (mAb >= 1 && mAb <= 12) pagosPorMes[mAb] = Math.round(((pagosPorMes[mAb] || 0) + Number(ab.monto)) * 100) / 100;
                                            }
                                        }
                                        if (ab.comprobante && !ultimoComprobante) ultimoComprobante = ab.comprobante;
                                    }
                                } else if (m.fecha) {
                                    const fP = m.fecha.split('-');
                                    if (fP.length >= 2) {
                                        const mAb = parseInt(fP[1], 10);
                                        if (mAb >= 1 && mAb <= 12) pagosPorMes[mAb] = Math.round(((pagosPorMes[mAb] || 0) + Number(mAbonado)) * 100) / 100;
                                    }
                                }
                            } catch (e) {
                                console.warn("Error leyendo abonos para estudiante:", e.message);
                            }
                        }

                        const dias = m.dias_restantes;
                        let urg = 'sin_fecha';
                        if (dias !== null && dias !== undefined) {
                            const dInt = Math.round(dias);
                            if (dInt < diasMinimos) diasMinimos = dInt;
                            if (dInt < 0) urg = 'vencido';
                            else if (dInt === 0) urg = 'vence_hoy';
                            else if (dInt <= 7) urg = 'urgente';
                            else if (dInt <= 15) urg = 'alerta';
                            else urg = 'a_tiempo';
                            m.dias_restantes = dInt;
                        } else {
                            m.dias_restantes = null;
                        }
                        m.urgencia = urg;
                        conceptosPendientes.push(m);
                    } else if (m.estado === 'Pagado' && m.tipo === 'Ingreso') {
                        totalComprometido += m.monto;
                        totalPagado += m.monto;

                        // Si en notas indica saldo pendiente ("debe 50", "a cuenta", etc.)
                        if (m.notas) {
                            const nLow = m.notas.toLowerCase();
                            if (nLow.includes('debe') || nLow.includes('a cuenta')) {
                                const matchDebe = m.notas.match(/debe\s+(\d+(?:\.\d+)?)/i);
                                const debeVal = matchDebe ? parseFloat(matchDebe[1]) : 50.0;
                                saldoPendiente += debeVal;
                                totalComprometido += debeVal;
                                tieneAbonosParciales = true;
                                m.urgencia = 'alerta';
                                conceptosPendientes.push({
                                    ...m,
                                    monto: debeVal,
                                    concepto: `Saldo Pendiente / Debe S/. ${debeVal.toFixed(2)}: ${m.concepto}`
                                });
                            }
                        }

                        // Registro de pago en el mes real de la fecha
                        if (m.fecha) {
                            const fP = m.fecha.split('-');
                            if (fP.length >= 2) {
                                const mNum = parseInt(fP[1], 10);
                                if (mNum >= 1 && mNum <= 12) {
                                    pagosPorMes[mNum] = Math.round(((pagosPorMes[mNum] || 0) + Number(m.monto)) * 100) / 100;
                                }
                            }
                        }
                    }
                }

                let estadoFinanciero = 'al_dia';
                let etiquetaEstado = 'Al Día (100% Completado)';
                let claseEstado = 'bg-emerald-100 text-emerald-800 border-emerald-300';
                let porcentajeAvance = 100.0;

                if (saldoPendiente > 0) {
                    if (tieneAbonosParciales) {
                        estadoFinanciero = 'faltan_completar';
                        etiquetaEstado = 'Falta Completar (Pago Parcial)';
                        claseEstado = 'bg-amber-100 text-amber-800 border-amber-300';
                        porcentajeAvance = totalComprometido > 0 ? Math.round((totalPagado / totalComprometido * 100) * 10) / 10 : 0;
                    } else {
                        estadoFinanciero = 'deben_todo';
                        etiquetaEstado = 'Debe Total (Sin Abonos)';
                        claseEstado = 'bg-rose-100 text-rose-800 border-rose-300';
                        porcentajeAvance = 0.0;
                    }
                }

                let urgenciaGlobal = 'al_dia';
                let msgUrgencia = 'Sin pagos pendientes';
                if (diasMinimos < 0) {
                    urgenciaGlobal = 'vencido';
                    msgUrgencia = `¡Vencido hace ${Math.abs(diasMinimos)} días!`;
                } else if (diasMinimos === 0) {
                    urgenciaGlobal = 'vence_hoy';
                    msgUrgencia = '¡Vence el día de hoy!';
                } else if (diasMinimos <= 7) {
                    urgenciaGlobal = 'urgente';
                    msgUrgencia = `Vence en ${diasMinimos} días (Próximo)`;
                } else if (diasMinimos <= 15) {
                    urgenciaGlobal = 'alerta';
                    msgUrgencia = `Vence en ${diasMinimos} días`;
                } else if (saldoPendiente > 0) {
                    urgenciaGlobal = 'a_tiempo';
                    msgUrgencia = `En plazo (${diasMinimos} días)`;
                }

                const esContinuante = vecesSacadoBoleta > 1;

                if (estadoFiltro === 'pendiente') {
                    const esSinAsignar = !est.carrera || est.carrera.trim() === '' || est.carrera === 'Sin Asignar' || est.carrera.includes('Pendiente');
                    const tieneDeuda = saldoPendiente > 0 || (est.notas && (est.notas.toLowerCase().includes('debe') || est.notas.toLowerCase().includes('cuenta')));
                    if (!tieneDeuda && !esSinAsignar && estadoFinanciero === 'al_dia') continue;
                } else if (estadoFiltro === 'continuantes') {
                    if (!esContinuante) continue;
                } else if (estadoFiltro === 'anulado') {
                    continue;
                } else if (estadoFiltro && estadoFinanciero !== estadoFiltro) {
                    continue;
                }

                resultados.push({
                    id: est.id,
                    codigo: est.codigo || `EST-${est.id}`,
                    ultimo_comprobante: ultimoComprobante || (est.codigo ? est.codigo.replace(/\D/g, '').padStart(7, '0') : null) || '---',
                    nombre: est.nombre,
                    dni: est.dni ? est.dni : '',
                    carrera: est.carrera || '',
                    grupo: est.grupo || '',
                    ciclo: est.ciclo || 'Ciclo Regular',
                    email: est.email || `${est.nombre.toLowerCase().replace(/ /g, '.')}@institucion.edu`,
                    telefono: est.telefono ? est.telefono : '',
                    turno: est.turno ? est.turno : '',
                    notas: ultimaNotaRecibo || est.notas || '',
                    total_recibos: vecesSacadoBoleta,
                    es_continuante: esContinuante,
                    lista_recibos: listaRecibos,
                    total_comprometido: Math.round(totalComprometido * 100) / 100,
                    total_pagado: Math.round(totalPagado * 100) / 100,
                    saldo_pendiente: Math.round(saldoPendiente * 100) / 100,
                    total_deuda: Math.round(saldoPendiente * 100) / 100,
                    pagos_por_mes: pagosPorMes,
                    porcentaje_avance: porcentajeAvance,
                    estado_financiero: estadoFinanciero,
                    etiqueta_estado: etiquetaEstado,
                    clase_estado: claseEstado,
                    urgencia_global: urgenciaGlobal,
                    msg_urgencia: msgUrgencia,
                    dias_minimos: diasMinimos,
                    total_pendientes_count: conceptosPendientes.length,
                    conceptos_pendientes: conceptosPendientes
                });
            }

            if (estadoFiltro === 'anulado') {
                const movsAnulados = db.prepare(`
                    SELECT id, comprobante, fecha, nombre, carrera, monto, estado, concepto, notas 
                    FROM movimientos 
                    WHERE estado = 'Anulado' 
                       OR LOWER(nombre) LIKE '%anulado%' 
                       OR LOWER(nombre) LIKE '%no existe%' 
                       OR LOWER(nombre) LIKE '%sin registro%'
                    ORDER BY comprobante ASC
                `).all();

                for (const ma of movsAnulados) {
                    resultados.push({
                        id: -ma.id,
                        codigo: 'REC-' + (ma.comprobante || ma.id),
                        ultimo_comprobante: ma.comprobante || '---',
                        nombre: ma.nombre,
                        dni: 'N/A',
                        carrera: ma.carrera || 'Sin Asignar (Pendiente)',
                        grupo: 'Talonario Anulado',
                        ciclo: 'N/A',
                        email: 'anulado@institucion.edu',
                        telefono: 'N/A',
                        turno: 'N/A',
                        notas: ma.notas || 'Boleta o comprobante anulado / sin emisión',
                        total_comprometido: 0,
                        total_pagado: 0,
                        saldo_pendiente: 0,
                        total_deuda: 0,
                        pagos_por_mes: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
                        porcentaje_avance: 0,
                        estado_financiero: 'anulado',
                        estado_academico: 'Anulado',
                        etiqueta_estado: '⚪ Comprobante Anulado',
                        clase_estado: 'bg-slate-100 text-slate-700 border-slate-300',
                        urgencia_global: 'anulado',
                        msg_urgencia: 'Registro anulado en talonario oficial',
                        dias_minimos: 999,
                        total_pendientes_count: 0,
                        conceptos_pendientes: []
                    });
                }
            }

            if (estadoFiltro === 'continuantes') {
                const mapaContUnicos = new Map();
                const mapDniAKey = new Map();
                const mapNomAKey = new Map();
                for (const item of resultados) {
                    const dClean = (item.dni || '').trim();
                    const nomLow = (item.nombre || '').toLowerCase().trim();
                    const keyCont = (dClean && dClean.length >= 6 && mapDniAKey.get(dClean))
                        || (nomLow && mapNomAKey.get(nomLow))
                        || ((dClean && dClean.length >= 6) ? `DNI:${dClean}` : `NOM:${nomLow}`);
                    if (dClean && dClean.length >= 6) mapDniAKey.set(dClean, keyCont);
                    if (nomLow) mapNomAKey.set(nomLow, keyCont);

                    if (!mapaContUnicos.has(keyCont)) {
                        const recibosAll = Array.isArray(item.lista_recibos) ? item.lista_recibos : [];
                        const sumaPagadoRecibos = recibosAll.length > 0
                            ? recibosAll.reduce((s, r) => s + Number(r.monto || 0), 0)
                            : Number(item.total_pagado || 0);
                        mapaContUnicos.set(keyCont, {
                            ...item,
                            total_pagado: Math.round(sumaPagadoRecibos * 100) / 100,
                            total_comprometido: Math.round((sumaPagadoRecibos + Number(item.saldo_pendiente || 0)) * 100) / 100,
                            ultimo_comprobante: (recibosAll[0] && recibosAll[0].comprobante) || item.ultimo_comprobante
                        });
                    } else {
                        const prev = mapaContUnicos.get(keyCont);
                        if (!prev.dni && item.dni) prev.dni = item.dni;
                        if (!prev.telefono && item.telefono) prev.telefono = item.telefono;
                        if (!prev.turno && item.turno) prev.turno = item.turno;
                    }
                }
                resultados.length = 0;
                resultados.push(...mapaContUnicos.values());
            }

            resultados.sort((a, b) => {
                const getRank = x => x.estado_financiero === 'deben_todo' ? 1 : (x.estado_financiero === 'faltan_completar' ? 2 : 3);
                if (getRank(a) !== getRank(b)) return getRank(a) - getRank(b);
                return a.dias_minimos - b.dias_minimos;
            });

            sendJSON(res, resultados);
            return;
        }

        if (pathname.match(/^\/api\/estudiantes\/(\d+)\/detalle$/) && method === 'GET') {
            const estId = parseInt(pathname.split('/')[3], 10);
            const est = db.prepare("SELECT * FROM estudiantes WHERE id = ?").get(estId);
            if (!est) {
                sendJSON(res, { error: "Estudiante no encontrado" }, 404);
                return;
            }

            const dniEstDet = (est.dni || '').trim();
            const nomEstDet = (est.nombre || '').trim();
            const movByNom = db.prepare(`
                SELECT *,
                       julianday(fecha_vencimiento) - julianday(date('now')) as dias_restantes
                FROM movimientos 
                WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?)) AND rol = 'Estudiante'
                ORDER BY fecha DESC, id DESC
            `).all(nomEstDet);
            const movByDni = (dniEstDet && dniEstDet.length >= 6)
                ? db.prepare(`
                    SELECT *,
                           julianday(fecha_vencimiento) - julianday(date('now')) as dias_restantes
                    FROM movimientos 
                    WHERE TRIM(COALESCE(dni, '')) = ? AND rol = 'Estudiante'
                    ORDER BY fecha DESC, id DESC
                `).all(dniEstDet)
                : [];
            const seenDet = new Set();
            const movimientos = [...movByDni, ...movByNom]
                .filter(m => { if (seenDet.has(m.id)) return false; seenDet.add(m.id); return true; })
                .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.id - a.id));

            const abonosDirectos = db.prepare(`
                SELECT a.id, a.fecha, a.monto, a.metodo_pago, a.comprobante, a.notas, m.concepto as concepto_original, a.movimiento_id
                FROM abonos a
                JOIN movimientos m ON a.movimiento_id = m.id
                WHERE LOWER(TRIM(m.nombre)) = LOWER(TRIM(?)) OR (LENGTH(?) >= 6 AND TRIM(COALESCE(m.dni, '')) = ?)
                ORDER BY a.fecha DESC
            `).all(nomEstDet, dniEstDet, dniEstDet);

            const pagosCompletos = movimientos
                .filter(m => m.estado === 'Pagado' && m.tipo === 'Ingreso')
                .map(m => ({
                    movimiento_id: m.id,
                    id: m.id,
                    fecha: m.fecha,
                    monto: m.monto,
                    metodo_pago: m.metodo_pago,
                    comprobante: m.comprobante,
                    notas: m.notas,
                    concepto_original: m.concepto
                }));

            const abonos = [...abonosDirectos];
            for (const p of pagosCompletos) {
                if (!abonos.some(a => a.movimiento_id == p.movimiento_id && a.comprobante == p.comprobante)) {
                    abonos.push(p);
                }
            }
            abonos.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

            let totalComprometido = 0;
            let totalPagado = 0;
            let saldoPendiente = 0;

            for (const m of movimientos) {
                totalComprometido += m.monto_total || m.monto;
                if (m.estado === 'Pendiente') {
                    totalPagado += m.monto_abonado || 0;
                    saldoPendiente += m.monto;
                } else if (m.estado === 'Pagado' && m.tipo === 'Ingreso') {
                    totalPagado += m.monto;
                }
            }

            const porcentajeAvance = totalComprometido > 0 ? Math.round((totalPagado / totalComprometido * 100) * 10) / 10 : 100.0;

            sendJSON(res, {
                estudiante: est,
                movimientos: movimientos,
                abonos: abonos,
                total_comprometido: Math.round(totalComprometido * 100) / 100,
                total_pagado: Math.round(totalPagado * 100) / 100,
                saldo_pendiente: Math.round(saldoPendiente * 100) / 100,
                porcentaje_avance: porcentajeAvance
            });
            return;
        }

        if (pathname === '/api/estudiantes/abonar' && method === 'POST') {
            const data = await parseBody(req);
            const movId = data.movimiento_id;
            const montoAbono = parseFloat(data.monto_abono || 0);
            const metodo = data.metodo_pago || 'Efectivo';
            const comp = data.comprobante || '';
            const notas = data.notas || '';
            const hoyStr = new Date().toISOString().split('T')[0];

            if (!movId || montoAbono <= 0) {
                sendJSON(res, { error: "Monto de abono o cuota inválida" }, 400);
                return;
            }

            const mov = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { error: "Movimiento no encontrado" }, 404);
                return;
            }

            const saldoActual = mov.monto;
            const abonadoActual = mov.monto_abonado || 0.0;

            if (montoAbono > saldoActual) {
                sendJSON(res, { error: `El abono (S/. ${montoAbono.toFixed(2)}) no puede exceder el saldo pendiente (S/. ${saldoActual.toFixed(2)})` }, 400);
                return;
            }

            const nuevoSaldo = Math.round((saldoActual - montoAbono) * 100) / 100;
            const nuevoAbonado = Math.round((abonadoActual + montoAbono) * 100) / 100;
            const nuevoEstado = nuevoSaldo === 0 ? 'Pagado' : 'Pendiente';
            const nuevaNota = (mov.notas || '') + ` [Abono S/. ${montoAbono.toFixed(2)} el ${hoyStr} (${metodo})]`;

            db.prepare("UPDATE movimientos SET monto = ?, monto_abonado = ?, estado = ?, notas = ? WHERE id = ?")
              .run(nuevoSaldo, nuevoAbonado, nuevoEstado, nuevaNota, movId);

            db.prepare("INSERT INTO abonos (movimiento_id, fecha, monto, metodo_pago, comprobante, notas) VALUES (?, ?, ?, ?, ?, ?)")
              .run(movId, hoyStr, montoAbono, metodo, comp, notas || `Abono a ${mov.concepto}`);

            const conceptoCaja = `Abono (${nuevoSaldo === 0 ? 'Liquidación total' : 'Pago parcial'}): ${mov.concepto}`;
            db.prepare(`
                INSERT INTO movimientos (fecha, tipo, estado, rol, nombre, carrera, concepto, monto, monto_total, monto_abonado, metodo_pago, fecha_vencimiento, comprobante, notas)
                VALUES (?, 'Ingreso', 'Pagado', 'Estudiante', ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
            `).run(hoyStr, mov.nombre, mov.carrera, conceptoCaja, montoAbono, montoAbono, montoAbono, metodo, comp || `ABO-${Date.now().toString().slice(-6)}`, `Ingreso real a caja por concepto de abono a cuota #${movId}`);

            guardarLibroExcelEnDisco();
            sendJSON(res, {
                success: true,
                message: `Abono de S/. ${montoAbono.toFixed(2)} registrado con éxito. ${nuevoSaldo === 0 ? '¡La cuota ha quedado 100% completada!' : `Saldo restante por completar: S/. ${nuevoSaldo.toFixed(2)}`}`,
                nuevo_saldo: nuevoSaldo,
                completado: nuevoSaldo === 0
            });
            return;
        }

        // Crear nuevo estudiante (admite 'Sin Asignar (Pendiente)' o cualquiera de las 7 carreras)
        if (pathname === '/api/estudiantes' && method === 'POST') {
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            if (!nombre) {
                sendJSON(res, { error: "El nombre del estudiante es obligatorio" }, 400);
                return;
            }
            const carrera = (data.carrera || 'Sin Asignar (Pendiente)').trim();
            const grupo = (data.grupo || 'Sin Asignar').trim();
            const ciclo = data.ciclo || 'Ciclo I';
            const telefono = data.telefono || '';
            const email = data.email || '';
            const estado = data.estado_academico || 'Activo';

            const lastId = (db.prepare("SELECT MAX(id) as m FROM estudiantes").get().m || 0) + 1;
            const codigo = data.codigo || `E${String(lastId).padStart(3, '0')}`;

            const dni = (data.dni || '').trim();
            const turno = (data.turno || 'Tarde').trim();
            const notas = (data.notas || '').trim();

            const info = db.prepare(`
                INSERT INTO estudiantes (codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(codigo, nombre, carrera, ciclo, email, telefono, estado, grupo, dni, turno, notas);

            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Estudiante registrado correctamente", id: info.lastInsertRowid, codigo });
            return;
        }

        // Asignar carrera / editar estudiante
        if ((pathname.startsWith('/api/estudiantes/') && (pathname.endsWith('/asignar') || pathname.endsWith('/editar'))) || (pathname.startsWith('/api/estudiantes/') && method === 'PUT')) {
            const parts = pathname.split('/');
            const estId = parseInt(parts[3], 10);
            const data = await parseBody(req);

            const prevEst = db.prepare("SELECT * FROM estudiantes WHERE id = ?").get(estId);
            if (!prevEst) {
                sendJSON(res, { error: "Estudiante no encontrado" }, 404);
                return;
            }

            const nombre = data.nombre !== undefined ? data.nombre.trim() : prevEst.nombre;
            const carrera = data.carrera !== undefined ? data.carrera.trim() : prevEst.carrera;
            const grupo = data.grupo !== undefined ? data.grupo.trim() : prevEst.grupo;
            const telefono = data.telefono !== undefined ? data.telefono : prevEst.telefono;
            const email = data.email !== undefined ? data.email : prevEst.email;
            const ciclo = data.ciclo !== undefined ? data.ciclo : prevEst.ciclo;
            const estado = data.estado_academico !== undefined ? data.estado_academico : prevEst.estado_academico;

            const dni = data.dni !== undefined ? data.dni.trim() : prevEst.dni;
            const turno = data.turno !== undefined ? data.turno.trim() : prevEst.turno;
            const notas = data.notas !== undefined ? data.notas.trim() : prevEst.notas;

            db.prepare(`
                UPDATE estudiantes 
                SET nombre = ?, carrera = ?, grupo = ?, telefono = ?, email = ?, ciclo = ?, estado_academico = ?, dni = ?, turno = ?, notas = ?
                WHERE id = ?
            `).run(nombre, carrera, grupo, telefono, email, ciclo, estado, dni, turno, notas, estId);

            // Sincronizar movimientos del estudiante ante cualquier asignación o cambio de carrera / grupo
            if (carrera !== undefined) {
                db.prepare("UPDATE movimientos SET carrera = ? WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?))").run(carrera, prevEst.nombre);
            }
            if (grupo !== undefined) {
                db.prepare("UPDATE movimientos SET grupo = ? WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?))").run(grupo, prevEst.nombre);
            }

            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Datos y carrera del estudiante actualizados correctamente" });
            return;
        }

        // Eliminar Estudiante (con sincronización inmediata a Excel)
        if (pathname.startsWith('/api/estudiantes/') && method === 'DELETE') {
            const parts = pathname.split('/');
            const id = parts[3];
            db.prepare("DELETE FROM estudiantes WHERE id = ?").run(id);
            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Estudiante eliminado y Excel sincronizado" });
            return;
        }

        // Endpoint para actualización completa y guardado de datos en disco (SQLite WAL + Excel + Backup + Balances)
        if (pathname === '/api/sistema/actualizar-todo' && (method === 'POST' || method === 'GET')) {
            try {
                // 1. Flush SQLite WAL a disco
                try { db.prepare("PRAGMA wal_checkpoint(PASSIVE)").run(); } catch (walErr) {}

                // 2. Guardar y sincronizar libro Excel completo en disco
                const excelEscrito = guardarLibroExcelEnDisco();

                // 3. Crear snapshot de respaldo automático
                let bkp = null;
                try { bkp = generarRespaldoCompleto('Actualizacion_Manual'); } catch (bkpErr) {}

                // 4. Calcular métricas actualizadas consolidadas
                const stats = db.prepare(`
                    SELECT 
                        SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END) as ingresos,
                        SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END) as egresos,
                        COUNT(*) as total_movimientos
                    FROM movimientos
                `).get();
                const totalEst = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
                const totalDoc = db.prepare("SELECT COUNT(*) as c FROM docentes").get().c;
                const balanceTotal = (stats.ingresos || 0) - (stats.egresos || 0);

                sendJSON(res, {
                    success: true,
                    mensaje: "Sistema, base de datos y Excel guardados y actualizados exitosamente en disco.",
                    timestamp: new Date().toISOString(),
                    excel_path: excelEscrito,
                    respaldo: bkp ? bkp.dbFile : null,
                    balance: balanceTotal,
                    total_ingresos: stats.ingresos || 0,
                    total_egresos: stats.egresos || 0,
                    total_movimientos: stats.total_movimientos || 0,
                    total_estudiantes: totalEst,
                    total_docentes: totalDoc
                });
                return;
            } catch (err) {
                console.error("Error al actualizar y guardar sistema:", err);
                sendJSON(res, { error: "Error al actualizar sistema: " + err.message }, 500);
                return;
            }
        }

        // Endpoint para sincronización explícita de Excel
        if (pathname === '/api/sistema/sincronizar-excel' && (method === 'POST' || method === 'GET')) {
            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Libro Excel sincronizado con éxito desde SQLite" });
            return;
        }

        // Endpoint para reconciliación e hidratación desde la base real de Excel (Recursos Propios)
        if ((pathname === '/api/sistema/reconciliar-excel-real' || pathname === '/api/sistema/importar-excel-real') && (method === 'POST' || method === 'GET')) {
            try {
                const resultado = reconciliarSistemaConExcelOficial();
                sendJSON(res, resultado);
            } catch (err) {
                sendJSON(res, { error: "Error al reconciliar sistema con Excel oficial: " + err.message }, 500);
            }
            return;
        }

        // -------------------------------------------------------------
        // 8. API: CONTROL DE DEUDORES / VENCIMIENTOS
        // -------------------------------------------------------------
        
        // -------------------------------------------------------------
        // CONTROL DE DEUDORES: GESTIÓN DE CUOTAS PENDIENTES
        // -------------------------------------------------------------
        if (pathname === '/api/deudores' && method === 'GET') {
            const carrera = parsedUrl.searchParams.get('carrera');
            const search = (parsedUrl.searchParams.get('search') || '').toLowerCase().trim();

            let q = "SELECT * FROM deudas_estudiantes WHERE estado = 'Pendiente'";
            const p = [];
            if (carrera) {
                q += " AND carrera = ?";
                p.push(carrera);
            }
            if (search) {
                q += " AND (LOWER(nombre) LIKE ? OR LOWER(dni) LIKE ?)";
                p.push(`%${search}%`, `%${search}%`);
            }
            q += " ORDER BY id DESC";

            const rows = db.prepare(q).all(...p);
            let deudores = rows.map(r => {
                let urg = 'a_tiempo';
                let msg = 'Cuota asignada';
                if (r.fecha_limite) {
                    const diffDays = Math.round((new Date(r.fecha_limite) - new Date()) / (1000 * 60 * 60 * 24));
                    if (diffDays < 0) { urg = 'vencido'; msg = `Vencido hace ${Math.abs(diffDays)} días`; }
                    else if (diffDays === 0) { urg = 'vence_hoy'; msg = '¡Vence hoy!'; }
                    else if (diffDays <= 7) { urg = 'urgente'; msg = `Vence en ${diffDays} días`; }
                }
                return {
                    id: r.id,
                    deuda_id: r.id,
                    estudiante_id: r.estudiante_id,
                    nombre: r.nombre,
                    dni: r.dni || 'Sin DNI',
                    telefono: r.telefono || 'Sin Celular',
                    carrera: r.carrera || 'General',
                    grupo: r.grupo || 'General',
                    concepto: r.concepto || 'Cuota Pendiente',
                    monto: r.monto_pendiente,
                    monto_total: r.monto_total,
                    monto_abonado: r.monto_abonado,
                    monto_pendiente: r.monto_pendiente,
                    falta_completar: r.monto_abonado > 0,
                    fecha_vencimiento: r.fecha_limite,
                    urgencia: urg,
                    mensaje_urgencia: msg,
                    notas: r.notas || ''
                };
            });

            // Deudores solo aparecen cuando son seleccionados/asignados manualmente por el usuario

            sendJSON(res, deudores);
            return;
        }

        if (pathname === '/api/deudores' && method === 'POST') {
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            if (!nombre) {
                sendJSON(res, { error: "El nombre del estudiante es obligatorio" }, 400);
                return;
            }
            const montoPendiente = parseFloat(data.monto_pendiente || data.monto || 0);
            if (isNaN(montoPendiente) || montoPendiente <= 0) {
                sendJSON(res, { error: "El monto de la cuota faltante debe ser mayor a cero" }, 400);
                return;
            }
            const montoTotal = parseFloat(data.monto_total || montoPendiente);
            const montoAbonado = parseFloat(data.monto_abonado || (montoTotal - montoPendiente) || 0);
            const estId = parseInt(data.estudiante_id || 0, 10);
            const dni = (data.dni || '').trim();
            const tel = (data.telefono || data.celular || '').trim();
            const carrera = (data.carrera || '').trim();
            const grupo = (data.grupo || '').trim();
            const concepto = (data.concepto || 'Cuota Pendiente de Módulo').trim();
            const fechaLimite = data.fecha_limite || '';
            const notas = data.notas || '';

            const stmt = db.prepare(`
                INSERT INTO deudas_estudiantes (estudiante_id, nombre, dni, telefono, carrera, grupo, concepto, monto_total, monto_abonado, monto_pendiente, fecha_limite, estado, notas)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?)
            `);
            const info = stmt.run(estId, nombre, dni, tel, carrera, grupo, concepto, montoTotal, montoAbonado, montoPendiente, fechaLimite, notas);
            const newDeudaId = Number(info.lastInsertRowid);

            sendJSON(res, {
                success: true,
                id: newDeudaId,
                nombre,
                monto_pendiente: montoPendiente,
                message: `Estudiante ${nombre} registrado en deudores con saldo pendiente de S/. ${montoPendiente.toFixed(2)}`
            });
            return;
        }

        if (pathname.startsWith('/api/deudores/') && method === 'DELETE') {
            const deudaId = parseInt(pathname.split('/')[3], 10);
            db.prepare("DELETE FROM deudas_estudiantes WHERE id = ?").run(deudaId);
            sendJSON(res, { success: true, message: "Registro de deudor eliminado correctamente" });
            return;
        }

        if (pathname === '/api/exportar/deudores-excel' && method === 'GET') {
            const rows = db.prepare("SELECT * FROM deudas_estudiantes WHERE estado = 'Pendiente' ORDER BY carrera ASC, nombre ASC").all();
            const data = [
                ['CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA'],
                ['PADRÓN OFICIAL DE ESTUDIANTES CON CUOTAS PENDIENTES (DEUDORES)'],
                ['Fecha de Generación:', new Date().toLocaleString('es-PE')],
                [],
                ['N°', 'FECHA ASIGNACIÓN', 'ESTUDIANTE', 'DNI', 'CELULAR', 'CARRERA / ESPECIALIDAD', 'GRUPO / SECCIÓN', 'CONCEPTO / CUOTA', 'COSTO TOTAL (S/.)', 'ABONADO (S/.)', 'PENDIENTE A COBRAR (S/.)', 'FECHA LÍMITE', 'ESTADO', 'NOTAS']
            ];

            let totalSaldo = 0;
            rows.forEach((r, idx) => {
                totalSaldo += r.monto_pendiente;
                data.push([
                    idx + 1,
                    r.created_at ? r.created_at.split(' ')[0] : '-',
                    r.nombre,
                    r.dni || '-',
                    r.telefono || '-',
                    r.carrera || '-',
                    r.grupo || '-',
                    r.concepto,
                    r.monto_total,
                    r.monto_abonado,
                    r.monto_pendiente,
                    r.fecha_limite || 'Sin fecha',
                    r.estado,
                    r.notas || ''
                ]);
            });

            data.push([]);
            data.push(['TOTAL PENDIENTE DE COBRANZA:', '', '', '', '', '', '', '', '', '', totalSaldo, '', '', '']);

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.aoa_to_sheet(data);
            XLSX.utils.book_append_sheet(wb, ws, 'DEUDORES_OFICIAL');

            const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
            res.writeHead(200, {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': 'attachment; filename="PADRON_DEUDORES_CETPRO_2026.xlsx"',
                'Content-Length': buf.length
            });
            res.end(buf);
            return;
        }

        // -------------------------------------------------------------
        // TARIFAS Y COSTOS OFICIALES POR MÓDULO Y CARRERA
        // -------------------------------------------------------------
        if (pathname === '/api/tarifas' && method === 'GET') {
            const tarifas = db.prepare("SELECT * FROM tarifas_modulos ORDER BY carrera ASC, id ASC").all();
            sendJSON(res, tarifas);
            return;
        }

        if (pathname === '/api/tarifas' && method === 'POST') {
            const data = await parseBody(req);
            if (Array.isArray(data)) {
                const updateStmt = db.prepare("UPDATE tarifas_modulos SET costo = ?, descripcion = ? WHERE id = ?");
                for (const t of data) {
                    if (t.id && t.costo !== undefined) {
                        updateStmt.run(parseFloat(t.costo) || 0, t.descripcion || '', t.id);
                    }
                }
            } else if (data.id) {
                db.prepare("UPDATE tarifas_modulos SET costo = ?, descripcion = ? WHERE id = ?").run(parseFloat(data.costo) || 0, data.descripcion || '', data.id);
            } else if (data.carrera && data.modulo) {
                db.prepare("INSERT INTO tarifas_modulos (carrera, modulo, costo, descripcion) VALUES (?, ?, ?, ?)").run(data.carrera, data.modulo, parseFloat(data.costo) || 150.00, data.descripcion || '');
            }
            sendJSON(res, { success: true, message: "Tarifas actualizadas correctamente" });
            return;
        }

        if (pathname.startsWith('/api/deudores/pagar/') && method === 'POST') {
            const movId = parseInt(pathname.split('/')[4], 10);
            const data = await parseBody(req);
            const metodo = data.metodo_pago || 'Efectivo';
            const hoyStr = new Date().toISOString().split('T')[0];

            const mov = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(movId);
            if (!mov) {
                sendJSON(res, { error: "Movimiento no encontrado" }, 404);
                return;
            }

            const saldo = mov.monto;
            const mTotal = mov.monto_total || saldo;

            db.prepare(`
                UPDATE movimientos 
                SET estado = 'Pagado', monto = ?, monto_abonado = ?, metodo_pago = ?, fecha = ?, notas = coalesce(notas, '') || ' [Liquidado al 100% el ' || ? || ']'
                WHERE id = ?
            `).run(saldo, mTotal, metodo, hoyStr, hoyStr, movId);

            guardarLibroExcelEnDisco();
            sendJSON(res, { success: true, message: "Deuda liquidada al 100% e ingresada a la caja exitosamente" });
            return;
        }

        // -------------------------------------------------------------
        // 9. API: PLANTILLA DE DOCENTES
        // -------------------------------------------------------------
        if (pathname === '/api/docentes' && method === 'GET') {
            const carrera = parsedUrl.searchParams.get('carrera');
            let q = `
                SELECT 
                    d.id, d.nombre, d.carrera, d.turno, d.cargo, d.email, d.telefono, d.especialidad, d.tipo_contrato,
                    COALESCE(SUM(CASE WHEN m.tipo = 'Egreso' AND m.estado = 'Pagado' THEN m.monto ELSE 0 END), 0) AS total_salidas,
                    COALESCE(SUM(CASE WHEN m.tipo = 'Ingreso' AND m.estado = 'Pagado' THEN m.monto ELSE 0 END), 0) AS total_ingresos,
                    COUNT(m.id) as total_movimientos
                FROM docentes d
                LEFT JOIN movimientos m ON LOWER(d.nombre) = LOWER(m.nombre) AND m.rol = 'Docente'
                WHERE 1=1
            `;
            const p = [];
            if (carrera) { q += " AND d.carrera = ?"; p.push(carrera); }
            q += " GROUP BY d.id ORDER BY d.id ASC";

            const rows = db.prepare(q).all(...p);
            const docentes = rows.map(r => ({
                ...r,
                total_salidas: Math.round(r.total_salidas * 100) / 100,
                total_ingresos: Math.round(r.total_ingresos * 100) / 100,
                balance_neto: Math.round((r.total_ingresos - r.total_salidas) * 100) / 100
            }));

            sendJSON(res, docentes);
            return;
        }

        // Modificar Docente (Nombre, Especialidad, Turno/Carrera, Teléfono)
        if (((pathname.match(/^\/api\/docentes\/(\d+)$/) && (method === 'PUT' || method === 'POST')) ||
             (pathname.match(/^\/api\/docentes\/(\d+)\/editar$/) && method === 'POST'))) {
            const docId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            const carrera = (data.carrera || '').trim();
            const especialidad = (data.especialidad || '').trim();
            const telefono = (data.telefono || '').trim();
            const email = (data.email || '').trim();

            if (!nombre) {
                sendJSON(res, { error: "El nombre del docente es obligatorio" }, 400);
                return;
            }

            try {
                const oldDoc = db.prepare("SELECT * FROM docentes WHERE id = ?").get(docId);
                if (!oldDoc) {
                    sendJSON(res, { error: "Docente no encontrado" }, 404);
                    return;
                }

                db.prepare(`
                    UPDATE docentes 
                    SET nombre = ?, carrera = ?, especialidad = ?, telefono = ?, email = ?
                    WHERE id = ?
                `).run(nombre, carrera, especialidad, telefono, email, docId);

                // Si cambió el nombre del docente, actualizar en grupos y movimientos asignados
                if (oldDoc.nombre !== nombre) {
                    db.prepare("UPDATE grupos SET encargado = ? WHERE encargado = ?").run(nombre, oldDoc.nombre);
                    db.prepare("UPDATE movimientos SET encargado = ? WHERE encargado = ?").run(nombre, oldDoc.nombre);
                }

                guardarLibroExcelEnDisco();
                sendJSON(res, { success: true, message: "Docente actualizado exitosamente y sincronizado con Excel" });
            } catch (err) {
                sendJSON(res, { error: "Error al actualizar docente: " + err.message }, 500);
            }
            return;
        }

        // Crear Nuevo Docente
        if (pathname === '/api/docentes' && method === 'POST') {
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            const carrera = (data.carrera || '').trim();
            const especialidad = (data.especialidad || '').trim();
            const telefono = (data.telefono || '').trim();
            const email = (data.email || '').trim();

            if (!nombre) {
                sendJSON(res, { error: "El nombre del docente es obligatorio" }, 400);
                return;
            }

            try {
                const info = db.prepare(`
                    INSERT INTO docentes (nombre, carrera, especialidad, telefono, email, tipo_contrato)
                    VALUES (?, ?, ?, ?, ?, 'Tiempo Completo')
                `).run(nombre, carrera, especialidad, telefono, email);
                sendJSON(res, { success: true, id: Number(info.lastInsertRowid), message: "Docente creado exitosamente" });
            } catch (err) {
                sendJSON(res, { error: "Error al registrar docente: " + err.message }, 500);
            }
            return;
        }

        if (pathname.match(/^\/api\/docentes\/(\d+)\/detalle$/) && method === 'GET') {
            const docId = parseInt(pathname.split('/')[3], 10);
            const doc = db.prepare("SELECT * FROM docentes WHERE id = ?").get(docId);
            if (!doc) {
                sendJSON(res, { error: "Docente no encontrado" }, 404);
                return;
            }

            const movimientos = db.prepare(`
                SELECT * FROM movimientos 
                WHERE LOWER(nombre) = LOWER(?) AND rol = 'Docente'
                ORDER BY fecha DESC
            `).all(doc.nombre);

            let salidas = 0;
            let entradas = 0;
            for (const m of movimientos) {
                if (m.estado === 'Pagado') {
                    if (m.tipo === 'Egreso') salidas += m.monto;
                    if (m.tipo === 'Ingreso') entradas += m.monto;
                }
            }

            sendJSON(res, {
                docente: doc,
                movimientos: movimientos,
                total_salidas: Math.round(salidas * 100) / 100,
                total_ingresos: Math.round(entradas * 100) / 100,
                balance_neto: Math.round((entradas - salidas) * 100) / 100
            });
            return;
        }

        // -------------------------------------------------------------
        // 10. API: CONFIGURACIÓN INSTITUCIONAL, SEDES Y FACTURACIÓN
        // -------------------------------------------------------------
        if (pathname === '/api/configuracion' && method === 'GET') {
            const cfg = obtenerConfiguracion();
            const prox = obtenerProximoCorrelativoAnio(cfg.anio_activo || '2026');
            sendJSON(res, {
                ...cfg,
                anio_activo: prox.anio_activo,
                correlativo_inicio: prox.correlativo_inicio,
                proximo_comprobante: prox.proximo_comprobante
            });
            return;
        }

        if (pathname === '/api/configuracion' && method === 'POST') {
            const data = await parseBody(req);
            guardarConfiguracion(data);
            if (data.correlativo_inicio) {
                const cfgAnio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'anio_activo'").get();
                const anioInt = parseInt(data.anio_activo || (cfgAnio ? cfgAnio.valor : '2026'), 10) || 2026;
                const corrClean = String(data.correlativo_inicio).replace(/\D/g, '') || '1';
                const corrPad = corrClean.padStart(6, '0');
                db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', ?)").run(corrPad);
                db.prepare("UPDATE anios_lectivos SET correlativo_inicio = ? WHERE anio = ?").run(corrPad, anioInt);
            }
            guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Config_Actualizada');
            const cfgOut = obtenerConfiguracion();
            const prox = obtenerProximoCorrelativoAnio(cfgOut.anio_activo || '2026');
            sendJSON(res, {
                success: true,
                message: "Configuración institucional y de facturación guardada exitosamente",
                configuracion: {
                    ...cfgOut,
                    correlativo_inicio: prox.correlativo_inicio,
                    proximo_comprobante: prox.proximo_comprobante
                }
            });
            return;
        }

        // -------------------------------------------------------------
        // 11. API: GESTIÓN DE CARRERAS Y ESPECIALIDADES TÉCNICAS
        // -------------------------------------------------------------
        if (pathname === '/api/carreras' && method === 'GET') {
            const rows = db.prepare(`
                SELECT 
                    c.id, c.nombre, c.codigo, c.descripcion,
                    (SELECT COUNT(*) FROM estudiantes e WHERE LOWER(TRIM(e.carrera)) = LOWER(TRIM(c.nombre))) as total_alumnos,
                    (SELECT COUNT(*) FROM docentes d WHERE LOWER(TRIM(d.carrera)) = LOWER(TRIM(c.nombre))) as total_docentes,
                    (SELECT GROUP_CONCAT(DISTINCT d.nombre) FROM docentes d WHERE LOWER(TRIM(d.carrera)) = LOWER(TRIM(c.nombre))) as docentes_nombres,
                    (SELECT GROUP_CONCAT(DISTINCT g.encargado) FROM grupos g WHERE LOWER(TRIM(g.carrera)) = LOWER(TRIM(c.nombre)) AND g.encargado != 'General' AND g.encargado != 'Por Asignar') as grupos_encargados,
                    (SELECT COALESCE(SUM(monto), 0) FROM movimientos m WHERE LOWER(TRIM(m.carrera)) = LOWER(TRIM(c.nombre)) AND m.tipo = 'Ingreso' AND m.estado = 'Pagado') as total_ingreso,
                    (SELECT COALESCE(SUM(monto), 0) FROM movimientos m WHERE LOWER(TRIM(m.carrera)) = LOWER(TRIM(c.nombre)) AND m.tipo = 'Egreso' AND m.estado = 'Pagado') as total_egreso,
                    (SELECT COALESCE(SUM(monto), 0) FROM movimientos m WHERE LOWER(TRIM(m.carrera)) = LOWER(TRIM(c.nombre)) AND m.tipo = 'Ingreso' AND m.estado = 'Pendiente') as total_deuda
                FROM carreras c
                ORDER BY c.nombre ASC
            `).all();
            const resCarreras = rows.map(r => ({
                ...r,
                total_ingreso: Math.round(r.total_ingreso * 100) / 100,
                total_egreso: Math.round(r.total_egreso * 100) / 100,
                total_deuda: Math.round(r.total_deuda * 100) / 100
            }));
            sendJSON(res, resCarreras);
            return;
        }

        if (pathname === '/api/carreras' && method === 'POST') {
            const data = await parseBody(req);
            const nombre = (data.nombre || '').trim();
            const codigo = (data.codigo || '').trim();
            const desc = (data.descripcion || '').trim();

            if (!nombre) {
                sendJSON(res, { error: "El nombre de la carrera o especialidad es obligatorio" }, 400);
                return;
            }

            try {
                const codFinal = codigo || `ESP-${String(Date.now()).slice(-4)}`;
                const info = db.prepare("INSERT INTO carreras (nombre, codigo, descripcion) VALUES (?, ?, ?)").run(nombre, codFinal, desc);
                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Nueva_Carrera_' + info.lastInsertRowid);
                sendJSON(res, { success: true, id: Number(info.lastInsertRowid), message: `Carrera "${nombre}" creada con éxito` });
            } catch (err) {
                sendJSON(res, { error: "Ya existe una carrera con ese nombre o error al guardar: " + err.message }, 400);
            }
            return;
        }

        // Modificar Nombre de Carrera / Especialidad (Actualiza en cascada estudiantes, movimientos, docentes y grupos)
        if (((pathname.match(/^\/api\/carreras\/(\d+)$/) && (method === 'PUT' || method === 'POST')) ||
             (pathname.match(/^\/api\/carreras\/(\d+)\/editar$/) && method === 'POST'))) {
            const carreraId = parseInt(pathname.split('/')[3], 10);
            const data = await parseBody(req);
            const nombreNuevo = (data.nombre || '').trim();
            const codigo = (data.codigo || '').trim();
            const desc = (data.descripcion || '').trim();

            if (!nombreNuevo) {
                sendJSON(res, { error: "El nombre de la carrera es obligatorio" }, 400);
                return;
            }

            try {
                const oldCarrera = db.prepare("SELECT * FROM carreras WHERE id = ?").get(carreraId);
                if (!oldCarrera) {
                    sendJSON(res, { error: "Carrera no encontrada" }, 404);
                    return;
                }

                const nombreAntiguo = oldCarrera.nombre;
                db.prepare(`
                    UPDATE carreras 
                    SET nombre = ?, codigo = COALESCE(NULLIF(?, ''), codigo), descripcion = ?
                    WHERE id = ?
                `).run(nombreNuevo, codigo, desc, carreraId);

                // Si el nombre cambió, actualizar en cascada en estudiantes, movimientos, docentes y grupos
                if (nombreAntiguo !== nombreNuevo) {
                    db.prepare("UPDATE estudiantes SET carrera = ? WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(nombreNuevo, nombreAntiguo);
                    db.prepare("UPDATE movimientos SET carrera = ? WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(nombreNuevo, nombreAntiguo);
                    db.prepare("UPDATE docentes SET carrera = ? WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(nombreNuevo, nombreAntiguo);
                    db.prepare("UPDATE grupos SET carrera = ? WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(nombreNuevo, nombreAntiguo);
                }

                guardarLibroExcelEnDisco();
                generarRespaldoCompleto('Edicion_Carrera_' + carreraId);
                sendJSON(res, { success: true, message: `Carrera actualizada a "${nombreNuevo}" exitosamente en todo el sistema` });
            } catch (err) {
                sendJSON(res, { error: "Error al actualizar carrera: " + err.message }, 500);
            }
            return;
        }

        if ((pathname === '/api/carreras/limpiar-vacias') && (method === 'POST' || method === 'DELETE')) {
            try {
                const todas = db.prepare(`
                    SELECT c.id, c.nombre,
                        (SELECT COUNT(*) FROM estudiantes e WHERE LOWER(TRIM(e.carrera)) = LOWER(TRIM(c.nombre))) as total_alumnos,
                        (SELECT COALESCE(SUM(monto), 0) FROM movimientos m WHERE LOWER(TRIM(m.carrera)) = LOWER(TRIM(c.nombre)) AND m.tipo = 'Ingreso' AND m.estado = 'Pagado') as total_ingreso
                    FROM carreras c
                `).all();

                const eliminadas = [];
                for (const c of todas) {
                    const nomNorm = (c.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
                    if (nomNorm === 'direccion institucional') continue; // NUNCA eliminar Dirección Institucional
                    const sinCarrera = nomNorm.includes('sin asignar');
                    const sinDinero = Number(c.total_ingreso || 0) <= 0;
                    const sinAlumnos = Number(c.total_alumnos || 0) <= 0;
                    if (sinCarrera || (sinAlumnos && sinDinero) || sinDinero) {
                        db.prepare("DELETE FROM carreras WHERE id = ?").run(c.id);
                        db.prepare("DELETE FROM tarifas_modulos WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(c.nombre);
                        eliminadas.push(c.nombre);
                    }
                }

                guardarLibroExcelEnDisco();
                sendJSON(res, {
                    success: true,
                    eliminadas,
                    cantidad: eliminadas.length,
                    message: eliminadas.length > 0
                        ? `Se limpiaron ${eliminadas.length} carreras sin alumnos o sin dinero (Dirección Institucional conservada).`
                        : `No hay carreras vacías o sin dinero para eliminar.`
                });
            } catch (err) {
                sendJSON(res, { error: "Error al limpiar carreras: " + err.message }, 500);
            }
            return;
        }

        if (pathname.startsWith('/api/carreras/') && method === 'DELETE') {
            const carreraId = parseInt(pathname.split('/')[3], 10);
            const carrera = db.prepare("SELECT * FROM carreras WHERE id = ?").get(carreraId);
            if (!carrera) {
                sendJSON(res, { error: "Carrera no encontrada" }, 404);
                return;
            }
            const nomNorm = (carrera.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
            if (nomNorm === 'direccion institucional') {
                sendJSON(res, { error: "No se puede eliminar Dirección Institucional (protegida por el sistema)." }, 400);
                return;
            }
            db.prepare("DELETE FROM carreras WHERE id = ?").run(carreraId);
            db.prepare("DELETE FROM tarifas_modulos WHERE LOWER(TRIM(carrera)) = LOWER(TRIM(?))").run(carrera.nombre);
            guardarLibroExcelEnDisco();
            generarRespaldoCompleto('Eliminada_Carrera_' + carreraId);
            sendJSON(res, { success: true, message: `Carrera "${carrera.nombre}" eliminada exitosamente` });
            return;
        }

        sendJSON(res, { error: "Ruta no encontrada" }, 404);

    } catch (err) {
        console.error("Error en petición HTTP:", err);
        sendJSON(res, { error: "Error interno del servidor", detalle: err.message }, 500);
    }
});

function abrirVentanaAplicacion(url) {
    if (process.env.NO_AUTO_OPEN === '1') return;
    try {
        if (process.platform === 'win32') {
            exec(`start msedge --app="${url}" --window-size=1300,850`, (edgeErr) => {
                if (edgeErr) {
                    exec(`start chrome --app="${url}" --window-size=1300,850`, (chromeErr) => {
                        if (chromeErr) {
                            exec(`cmd /c start "" "${url}"`);
                        }
                    });
                }
            });
        } else {
            const startCmd = process.platform === 'darwin' ? 'open' : 'xdg-open';
            exec(`${startCmd} "${url}"`);
        }
    } catch (e) {
        // Silencioso
    }
}

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`===================================================================`);
        console.log(`  El sistema ya se encuentra en ejecución en http://127.0.0.1:${PORT}`);
        console.log(`  Abriendo ventana de la aplicación de escritorio...`);
        console.log(`===================================================================`);
        abrirVentanaAplicacion(`http://127.0.0.1:${PORT}`);
    } else {
        console.error('[SERVER ERROR]:', err);
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`===================================================================`);
    console.log(`  CETPRO SAN MIGUEL - MICAELA BASTIDAS PUYUCAMA${IS_DEMO ? ' [MODO DEMO]' : ''}`);
    console.log(`  Sistema Educaja Pro activo en http://127.0.0.1:${PORT}`);
    console.log(`  Modo de Ejecución: ${IS_DEMO ? 'DEMO / PRUEBAS (Aislado - Datos ficticios)' : 'PRODUCCIÓN OFICIAL'}`);
    console.log(`  Directorio de Datos: ${DATA_DIR}`);
    console.log(`  Base de Datos SQLite: ${DB_PATH}`);
    console.log(`  Sistema de Respaldos de BD activo en: ${BACKUPS_DIR}`);
    console.log(`===================================================================`);

    abrirVentanaAplicacion(`http://127.0.0.1:${PORT}`);
});
