const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

function ejecutarReconciliacionExcelReal(dbPath, excelFile) {
    const db = new DatabaseSync(dbPath);
    if (!fs.existsSync(excelFile)) {
        throw new Error('Archivo Excel no encontrado: ' + excelFile);
    }
    const wb = XLSX.readFile(excelFile);
    const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
    if (!ws) {
        throw new Error("No se encontró la hoja oficial 'RECAUDOS  INGRESOS CETPRO MICAE'");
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
        if (s === 'ANULADO' || s === 'NO EXISTE BOLETA') return s;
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
        if (p.includes('ELECTRONICA') || p.includes('ELECTRICIDAD')) return 'Electricidad y Electrónica';
        return 'Sin Asignar (Pendiente)';
    }

    function mapConcepto(prog, mod) {
        const p = (prog || '').toUpperCase();
        const m = (mod || '').toUpperCase();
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
        const t = (turno || '').toLowerCase();
        let tStr = 'Mañana';
        if (t.includes('tarde')) tStr = 'Tarde';
        else if (t.includes('noche')) tStr = 'Noche';
        return `${carrera} - Turno ${tStr}`;
    }

    const recs = [];
    for (let i = 4; i < rows.length; i++) {
        const r = rows[i];
        if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
        const num = parseInt(r[0], 10);
        if (isNaN(num)) continue;

        const nombreRaw = r[2] ? String(r[2]).trim() : '';
        if (!nombreRaw) continue; // Talonarios en blanco futuros sin emitir (842 en adelante)
        const progRaw = r[3] ? String(r[3]).trim() : '';
        const montoRaw = r[4];
        const modRaw = r[5] ? String(r[5]).trim() : '';
        const turnoRaw = r[6] ? String(r[6]).trim() : 'Mañana';
        const dniRaw = r[7] !== undefined && r[7] !== null ? String(r[7]).trim() : '';
        const celRaw = r[8] !== undefined && r[8] !== null ? String(r[8]).trim() : '';
        const obsRaw = r[9] ? String(r[9]).trim() : '';

        const isAnulado = ['ANULADO', 'NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(nombreRaw.toUpperCase());
        const cleanNom = cleanStudentName(nombreRaw);
        const carrera = isAnulado ? 'Sin Asignar (Pendiente)' : mapProgramaToCarrera(progRaw);
        const monto = isAnulado ? 0 : (parseFloat(montoRaw) || 0);
        const fecha = parseExcelDate(r[1]);
        const concepto = isAnulado ? 'Anulado' : mapConcepto(progRaw, modRaw);
        const comprobante = String(num).padStart(7, '0');
        const encargado = assignDocente(carrera, turnoRaw, obsRaw);
        const grupo = assignGrupo(carrera, turnoRaw);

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
            isAnulado
        });
    }

    console.log(`Reconciliando ${recs.length} recibos desde Excel oficial...`);

    const updateMov = db.prepare(`
        UPDATE movimientos SET
            fecha = ?, nombre = ?, carrera = ?, concepto = ?, monto = ?,
            monto_total = ?, monto_abonado = ?, metodo_pago = 'Efectivo',
            notas = ?, grupo = ?, encargado = ?, dni = ?, turno = ?, anio = 2026
        WHERE comprobante = ?
    `);

    const insertMov = db.prepare(`
        INSERT INTO movimientos (
            fecha, tipo, estado, rol, nombre, carrera, concepto, monto,
            monto_total, monto_abonado, metodo_pago, comprobante, notas,
            created_at, grupo, encargado, dni, turno, anio
        ) VALUES (
            ?, 'Ingreso', 'Pagado', 'Estudiante', ?, ?, ?, ?,
            ?, ?, 'Efectivo', ?, ?,
            datetime('now', 'localtime'), ?, ?, ?, ?, 2026
        )
    `);

    const comprobantesInExcel = new Set(recs.map(r => r.comprobante));

    for (const r of recs) {
        const exists = db.prepare('SELECT id FROM movimientos WHERE comprobante = ?').get(r.comprobante);
        const notas = r.obs ? `${r.concepto} (${r.carrera}) - ${r.obs}` : `${r.concepto} (${r.carrera})`;
        if (exists) {
            updateMov.run(
                r.fecha, r.nombre, r.carrera, r.concepto, r.monto,
                r.monto, r.monto, notas, r.grupo, r.encargado, r.dni, r.turno,
                r.comprobante
            );
        } else {
            insertMov.run(
                r.fecha, r.nombre, r.carrera, r.concepto, r.monto,
                r.monto, r.monto, r.comprobante, notas,
                r.grupo, r.encargado, r.dni, r.turno
            );
        }
    }

    // Limpiar cualquier movimiento no presente en Excel
    const allDbMovs = db.prepare('SELECT id, comprobante FROM movimientos').all();
    let cleanedMovs = 0;
    for (const m of allDbMovs) {
        if (!comprobantesInExcel.has(m.comprobante)) {
            db.prepare('DELETE FROM movimientos WHERE id = ?').run(m.id);
            cleanedMovs++;
        }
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

    return {
        recibosProcesados: recs.length,
        totalRecaudado,
        movimientosDepurados: cleanedMovs,
        estudiantes: estCount
    };
}

const res = ejecutarReconciliacionExcelReal('caja_institucional.db', '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
console.log('Resultado Reconciliación:', res);
