const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

const ROOT_DIR = path.join(__dirname, '..');
const DB_PATH = path.join(ROOT_DIR, 'caja_institucional.db');
const EXCEL_OFICIAL = path.join(ROOT_DIR, '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const JSON_OFICIAL = path.join(ROOT_DIR, '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json');

// Respaldo de seguridad antes de aplicar actualización 601-852
const tsBackup = new Date().toISOString().replace(/[:.]/g, '-');
fs.copyFileSync(DB_PATH, path.join(ROOT_DIR, 'backups', `Pre_Actualizacion_601_852_${tsBackup}.db`));

const rawCsvMatch = fs.readFileSync(path.join(__dirname, 'analizar_csv_601_852.js'), 'utf8').match(/const rawCsv = `([\s\S]*?)`;/);
const rawCsv = rawCsvMatch[1];

function parseCSVLine(line) {
    const res = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') inQuotes = !inQuotes;
        else if (c === ',' && !inQuotes) { res.push(cur.trim()); cur = ''; }
        else cur += c;
    }
    res.push(cur.trim());
    return res;
}

function parseDateClean(val) {
    if (!val || val === 'N/A' || val === 'null') return 'N/A';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{5}$/.test(s)) {
        const d = XLSX.SSF.parse_date_code(Number(s));
        if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    }
    if (s.includes('//')) {
        const parts = s.split('//');
        const dm = parts[0].split('/');
        return `${parts[1]}-${String(dm[1]).padStart(2, '0')}-${String(dm[0]).padStart(2, '0')}`;
    }
    if (s.includes('/')) {
        const parts = s.split('/');
        if (parts.length === 3 && parts[2].length === 4) {
            return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
    }
    return s;
}

function cleanStudentName(raw) {
    if (!raw) return '';
    let s = raw.trim();
    const upper = s.toUpperCase();
    if (upper === 'ANULADO' || upper === 'NO EXISTE BOLETA') return upper;
    if (upper.includes('I.E.S.')) return s;

    // Correcciones canónicas de variantes del mismo alumno en talonario
    if (s.includes('HILASACA COLQUEH.') && s.includes('Yuly')) return 'Yuly Noemi Hilasaca Colquehuanca';
    if (s.includes('HILASACA COLQUEH.') && s.includes('Jean')) return 'Jean Marco Hilasaca Colquehuanca';
    if (s.includes('CABRERA L.') && s.includes('Naleli')) return 'Nayeli Lisbeth Cabrera Larico';
    if (s.includes('CABRERA LARICO') && s.includes('Nayeli')) return 'Nayeli Lisbeth Cabrera Larico';
    if (s.includes('LUQUE CATUNTA') && s.includes('Maribel')) return 'Maribel Luque Cantuta';
    if (s.includes('HANCCO RAMOS') && s.includes('Draulio')) return 'Braulio Alipio Hancco Ramos';
    if (s.includes('TUERO VILCA') && s.includes('Rita')) return 'Rita Edith Tuiro Vilca';
    if (s.includes('OJEDA POMA') && s.includes('Alcina')) return 'Alicia Ojeda Poma';
    if (s.includes('TRUJILLO CONDORI') && s.includes('Yessica')) return 'Yesica Trujillano Condori';
    if (s.includes('PUMA QUISPE') && s.includes('Edith')) return 'Edith Medaly Puma Quispe';
    if (s.includes('QUISPE CARCAHUSTO') && s.includes('Dianet')) return 'Dianeth Amelia Quispe Carcahusto';
    if (s.includes('RAMIREZ APAZA') && s.includes('Ruben')) return 'Ruben Jobel Ramirez Apaza';
    if (s.includes('QUISPE MAMANI') && s.includes('Beatriz')) return 'Beatriz Mariela Quispe Mamani';
    if (s.includes('MAMANI HANCCO') && s.includes('Ruth')) return 'Ruth Elena Mamani Hancco';
    if (s.includes('MAMANI CERPA') && s.includes('Cintia')) return 'Cynthia Lizbeth Mamani Cerpa';

    if (s.includes(',')) {
        const parts = s.split(',');
        const ape = parts[0].trim();
        const nom = parts.slice(1).join(' ').trim();
        // Title Case apellidos + nombres limpiamente
        const full = `${nom} ${ape}`.replace(/\s+/g, ' ').trim();
        return full.split(' ').map(w => w.length > 1 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toUpperCase()).join(' ')
            .replace(/\bDe\b/g, 'de').replace(/\bDel\b/g, 'del').replace(/\bLa\b/g, 'la').replace(/\bY\b/g, 'y');
    }
    return s.replace(/\s+/g, ' ');
}

function normStr(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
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
    if (p.includes('ANULADO')) return 'Sin Asignar (Pendiente)';
    return 'Sin Asignar (Pendiente)';
}

function mapConcepto(prog, mod, obs) {
    const p = (prog || '').toUpperCase();
    const m = (mod || '').toUpperCase();
    const o = (obs || '').toUpperCase();
    if (p.includes('ANULADO')) return 'Anulado';
    if (p.includes('CONVENIO')) return 'Convenio Interinstitucional';
    if (m.includes('CETIFICADO') || m.includes('CERTIFICADO') || o.includes('CERTIF')) return 'Certificado Modular';
    if (p.includes('TITULACION') || m.includes('TITULO')) return 'Titulación';
    if (m.includes('I-II') || m.includes('1-2') || m.includes('1 Y 2')) return 'Módulo I y Módulo 2';
    if (m.includes('MODULO  II') || m.includes('MODULO II') || m.includes('MODULO 2')) return 'Módulo II';
    if (m.includes('MODULO') || m.includes('MOD')) return 'Módulo I';
    return 'Matrícula';
}

function normalizeTurno(t) {
    const up = (t || '').toUpperCase().trim();
    if (up.includes('TARDE')) return 'Tarde';
    if (up.includes('NOCHE')) return 'Noche';
    if (up.includes('VIRTUAL')) return 'Virtual';
    if (up.includes('SABADO') || up.includes('SÁBADO')) return 'Sábado';
    if (up.includes('MAÑANA') || up.includes('MANANA')) return 'Mañana';
    return '';
}

function assignDocente(carrera, turno, observ) {
    const o = (observ || '').toUpperCase();
    if (o.includes('CARMEN')) return 'VILLANUEVA PUMA, Carmen Rosa';
    if (o.includes('FIDELA')) return 'GUTIERREZ LOZA, Fidela';
    const t = (turno || '').toUpperCase();
    if (carrera === 'Mecánica de Motos') return 'MAQUERA GIL, Aníbal Bruno';
    if (carrera === 'Peluquería y Barbería') {
        if (t.includes('NOCHE')) return 'GUTIERREZ LOZA, Fidela';
        if (t.includes('TARDE')) return 'CCOLLA VILLANUEVA, María Azucena';
        return 'AYNA CABRERA, Alejandrina';
    }
    if (carrera === 'Corte y Ensamblaje') {
        if (t.includes('NOCHE')) return 'LARICO CANAHUIRE, Teófilo';
        if (t.includes('TARDE')) return 'CHURA MAMANI, René Prudencio';
        return 'FLORES LLANO, Liz Elvira';
    }
    if (carrera === 'Computación e Informática') return 'CHURA COAQUIPA, Magda';
    if (carrera === 'Carpintería Metálica') return 'CCOSI QUENAYA, Cesáreo Julio';
    if (carrera === 'Mecánica Automotriz') return 'VELASQUEZ VILCA, Edgar';
    if (carrera === 'Electricidad y Electrónica') return 'HUANCA CASTRO, Serafín';
    if (carrera === 'General') return 'PAREDES FELICIANO, Eloy Valerio';
    return 'PAREDES FELICIANO, Eloy Valerio';
}

function assignGrupo(carrera, turno) {
    if (carrera === 'Sin Asignar (Pendiente)') return 'Sin Asignar (Pendiente)';
    if (carrera === 'General') return 'General';
    const t = turno || 'Tarde';
    if (carrera === 'Computación e Informática') return `Computación e Informática - Turno ${t}`;
    if (carrera === 'Corte y Ensamblaje') return `Corte y Ensamblaje - Turno ${t === 'Virtual' ? 'Tarde' : t}`;
    if (carrera === 'Peluquería y Barbería') return `Peluquería y Barbería - Turno ${t === 'Virtual' ? 'Mañana' : t}`;
    if (carrera === 'Mecánica de Motos') return 'Mecánica de Motos - Turno Mañana';
    if (carrera === 'Mecánica Automotriz') return 'Mecánica Automotriz - Turno Tarde';
    if (carrera === 'Electricidad y Electrónica') return 'Electricidad y Electrónica - Turno Tarde';
    if (carrera === 'Carpintería Metálica') return 'Carpintería Metálica - Turno Tarde';
    return `${carrera} - Turno ${t}`;
}

const rawLines = rawCsv.split('\n').filter(l => l.trim().length > 0);
const movs = [];
const studentAgg = []; // consolidado único

for (const line of rawLines) {
    const c = parseCSVLine(line);
    const num = parseInt(c[0], 10);
    const comprobante = String(num).padStart(7, '0');
    const fecha = parseDateClean(c[1]);
    const rawNom = (c[2] || '').trim();
    const progRaw = (c[3] || '').trim();
    const montoRaw = parseFloat(c[4]) || 0;
    const modRaw = (c[5] || '').trim();
    const turnoClean = normalizeTurno(c[6]) || (progRaw.toUpperCase().includes('COMPUTACION') ? 'Tarde' : 'Mañana');
    const dni = (c[7] || '').trim();
    const cel = (c[8] || '').trim();
    const obsRaw = (c[9] || '').trim();

    const isEnBlanco = !rawNom && !progRaw && montoRaw === 0;
    const isAnulado = isEnBlanco || rawNom.toUpperCase() === 'ANULADO' || rawNom.toUpperCase() === 'NO EXISTE BOLETA' || progRaw.toUpperCase() === 'ANULADO';
    const isInst = rawNom.toUpperCase().includes('I.E.S.');

    const nombre = isEnBlanco ? 'Sin Registro (En Blanco)' : cleanStudentName(rawNom);
    const carrera = isAnulado ? 'Sin Asignar (Pendiente)' : mapProgramaToCarrera(progRaw);
    const concepto = isEnBlanco ? 'Anulado' : mapConcepto(progRaw, modRaw, obsRaw);
    const monto = isAnulado ? 0 : montoRaw;
    const estado = isAnulado ? 'Anulado' : 'Pagado';
    const rol = isInst ? 'Institución' : 'Estudiante';
    const grupo = isAnulado ? 'Sin Asignar (Pendiente)' : assignGrupo(carrera, turnoClean);
    const encargado = assignDocente(carrera, turnoClean, obsRaw);

    let notasMov = '';
    if (isAnulado) {
        notasMov = isEnBlanco ? 'Comprobante en blanco' : (obsRaw || rawNom || 'Anulado');
    } else if (isInst) {
        notasMov = obsRaw ? `Convenio Interinstitucional - ${obsRaw}` : 'Convenio Interinstitucional';
    } else {
        const extra = progRaw.toUpperCase().includes('SISTEMAS ELECTRICOS') ? 'Sistemas Eléctricos Mantenimiento' : '';
        const obsParts = [obsRaw, extra].filter(Boolean).join(' · ');
        notasMov = obsParts ? `${concepto} (${carrera}) - ${obsParts}` : `${concepto} (${carrera})`;
    }

    movs.push({
        num,
        comprobante,
        fecha,
        tipo: 'Ingreso',
        estado,
        rol,
        nombre,
        carrera,
        concepto,
        monto,
        monto_total: monto,
        monto_abonado: estado === 'Pagado' ? monto : 0,
        metodo_pago: obsRaw.toUpperCase().includes('YAPE') ? 'Yape / Plin' : 'Efectivo',
        notas: notasMov,
        grupo,
        encargado,
        dni,
        telefono: cel,
        turno: turnoClean || 'Mañana',
        anio: 2026,
        raw: { num, fecha, rawNom, progRaw, monto, modRaw, turnoRaw: c[6] || '', dni, cel, obsRaw }
    });

    // Agregar al padrón único si es estudiante real
    if (!isAnulado && !isInst && nombre) {
        const nNorm = normStr(nombre);
        let st = null;
        if (dni && dni.length >= 6) {
            st = studentAgg.find(x => x.dni === dni || (x.dnis && x.dnis.has(dni)));
        }
        if (!st) {
            st = studentAgg.find(x => normStr(x.nombre) === nNorm);
        }
        if (!st) {
            st = {
                nombre,
                dni: dni || '',
                dnis: new Set(dni ? [dni] : []),
                telefono: cel || '',
                carrera,
                grupo,
                turno: turnoClean || 'Mañana',
                ultimoComprobante: comprobante,
                notas: notasMov,
                ciclo: concepto.includes('II') || concepto.includes('2') ? 'Ciclo II' : 'Ciclo I',
                count: 0
            };
            studentAgg.push(st);
        }
        st.count++;
        if (dni && !st.dni) st.dni = dni;
        if (dni) st.dnis.add(dni);
        if (cel && !st.telefono) st.telefono = cel;
        if (carrera && carrera !== 'Sin Asignar (Pendiente)') st.carrera = carrera;
        if (grupo && grupo !== 'Sin Asignar (Pendiente)') st.grupo = grupo;
        if (turnoClean) st.turno = turnoClean;
        st.ultimoComprobante = comprobante;
        st.notas = notasMov; // La última observación registrada
        if (concepto.includes('II') || concepto.includes('2')) st.ciclo = 'Ciclo II';
    }
}

console.log(`✔ Movimientos procesados: ${movs.length} (Recibos 601 al 852)`);
const totalPagado = movs.filter(m => m.estado === 'Pagado').reduce((a, b) => a + b.monto, 0);
console.log(`✔ Total recaudado oficial (Pagado): S/. ${totalPagado.toFixed(2)}`);
console.log(`✔ Estudiantes únicos consolidados: ${studentAgg.length}`);
console.log(`✔ Estudiantes continuantes (2+ recibos): ${studentAgg.filter(s => s.count > 1).length}`);

// Actualizar SQLite
const db = new DatabaseSync(DB_PATH);

// Asegurar columna correlativo_inicio en anios_lectivos
const colsAnios = db.prepare("PRAGMA table_info(anios_lectivos)").all().map(c => c.name);
if (!colsAnios.includes('correlativo_inicio')) {
    db.exec("ALTER TABLE anios_lectivos ADD COLUMN correlativo_inicio TEXT DEFAULT '000001'");
}

db.exec('BEGIN TRANSACTION;');
try {
    db.exec('DELETE FROM movimientos;');
    db.exec('DELETE FROM estudiantes;');
    db.exec('DELETE FROM deudas_estudiantes;');
    try { db.exec("DELETE FROM sqlite_sequence WHERE name IN ('movimientos', 'estudiantes', 'deudas_estudiantes');"); } catch (e) {}

    // Insertar Estudiantes Únicos
    const insEst = db.prepare(`
        INSERT INTO estudiantes (codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas)
        VALUES (?, ?, ?, ?, '', ?, 'Matriculado', ?, ?, ?, ?)
    `);
    studentAgg.forEach((s, idx) => {
        const codigo = `EST-${String(idx + 1).padStart(3, '0')}`;
        insEst.run(codigo, s.nombre, s.carrera, s.ciclo, s.telefono || '', s.grupo, s.dni || '', s.turno, s.notas || '');
    });

    // Insertar 252 Movimientos (601 a 852)
    const insMov = db.prepare(`
        INSERT INTO movimientos (
            fecha, tipo, estado, rol, nombre, carrera, concepto, monto, monto_total, monto_abonado,
            metodo_pago, comprobante, notas, created_at, grupo, encargado, dni, turno, anio
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, datetime('now', 'localtime'), ?, ?, ?, ?, 2026
        )
    `);
    for (const m of movs) {
        insMov.run(
            m.fecha, m.tipo, m.estado, m.rol, m.nombre, m.carrera, m.concepto,
            m.monto, m.monto_total, m.monto_abonado, m.metodo_pago, m.comprobante,
            m.notas, m.grupo, m.encargado, m.dni, m.turno
        );
    }

    // Actualizar anios_lectivos 2026
    db.prepare(`
        UPDATE anios_lectivos SET
            estado = 'ACTIVO',
            saldo_inicial = 0.0,
            saldo_final = ?,
            total_ingresos = ?,
            total_egresos = 0.0,
            total_estudiantes = ?,
            total_movimientos = ?,
            correlativo_inicio = '000601',
            notas = 'Año Lectivo y Fiscal 2026 Oficial (Recibos 601-852)'
        WHERE anio = 2026
    `).run(totalPagado, totalPagado, studentAgg.length, movs.length);

    db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
    db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', '000601')").run();

    db.exec('COMMIT;');
} catch (err) {
    db.exec('ROLLBACK;');
    throw err;
}

// Reconstruir 19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx & JSON con las 252 filas exactas
const headerAOA = [
    ['CETPRO "MICAELA BASTIDAS " 2026 INGRESOS RECURSOS PROPIOS'],
    [],
    [],
    ['N° RECIBO', 'FECHA', 'APELLIDOS NOMBRES', 'PROGRAMA DE ESTUDIO', 'MONTO', 'MODULO', 'TURNO', 'DNI', 'N° CEL.', 'OBSERV. ']
];

const toExcelRow = (m) => [
    m.num,
    m.raw.fecha === 'N/A' ? '' : m.raw.fecha,
    m.raw.rawNom,
    m.raw.progRaw,
    m.raw.monto || (m.estado === 'Anulado' ? '' : 0),
    m.raw.modRaw,
    m.raw.turnoRaw,
    m.raw.dni,
    m.raw.cel,
    m.raw.obsRaw
];

const newWb = XLSX.utils.book_new();
const mainData = [...headerAOA, ...movs.map(toExcelRow)];
XLSX.utils.book_append_sheet(newWb, XLSX.utils.aoa_to_sheet(mainData), 'RECAUDOS  INGRESOS CETPRO MICAE');

const sheetsFilter = [
    { name: 'COMPUTACION INFORMATICA', match: m => m.raw.progRaw.toUpperCase().includes('COMPUTACION') },
    { name: 'PELUQUERIA Y BARBERIA', match: m => m.raw.progRaw.toUpperCase().includes('PELUQUERIA') },
    { name: 'CORTE ENSAMBL', match: m => m.raw.progRaw.toUpperCase().includes('CORTE') },
    { name: 'MOTOS', match: m => m.raw.progRaw.toUpperCase().includes('MOTOS') },
    { name: 'AUTOMOTORIZ', match: m => m.raw.progRaw.toUpperCase().includes('AUTOMOTORIZ') },
    { name: 'ELECTRONICA', match: m => m.raw.progRaw.toUpperCase().includes('ELECTRONICA') || m.raw.progRaw.toUpperCase().includes('ELECTRICOS') },
    { name: 'CARPINTERIA METALICA', match: m => m.raw.progRaw.toUpperCase().includes('CARPINTERIA') },
    { name: 'SIN PROGRAMA', match: m => m.estado === 'Anulado' || m.raw.progRaw.toUpperCase().includes('CONVENIO') || !m.raw.progRaw }
];

for (const sf of sheetsFilter) {
    const subRows = [...headerAOA, ...movs.filter(sf.match).map(toExcelRow)];
    XLSX.utils.book_append_sheet(newWb, XLSX.utils.aoa_to_sheet(subRows), sf.name);
}

XLSX.writeFile(newWb, EXCEL_OFICIAL);

const jsonOut = movs.map(m => ({
    numero_recibo: m.comprobante,
    fecha: m.fecha === 'N/A' ? null : m.fecha,
    apellidos_nombres: m.raw.rawNom || m.nombre,
    programa_estudio: m.raw.progRaw,
    monto: m.monto,
    modulo: m.raw.modRaw,
    turno: m.raw.turnoRaw,
    dni: m.dni || null,
    celular: m.telefono || null,
    observacion: m.raw.obsRaw || null
}));
fs.writeFileSync(JSON_OFICIAL, JSON.stringify(jsonOut, null, 2), 'utf8');

console.log('✔ Excel oficial y JSON actualizados a 252 recibos (601-852).');
