const XLSX = require('xlsx');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');

function migrateEstudiantesTable(db) {
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='estudiantes'").get();
  if (sql && sql.sql.includes('nombre TEXT NOT NULL UNIQUE')) {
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
}

function syncDatabase(dbPath, excelFile) {
  console.log(`\n=== Sincronizando base de datos: ${dbPath} ===`);
  const db = new DatabaseSync(dbPath);
  migrateEstudiantesTable(db);

  const wb = XLSX.readFile(excelFile);
  const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

  function parseDate(val) {
    if (!val || val === 'N/A' || val === 'null') return 'N/A';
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
      return `${parts[1]}-${mon}-${day}`;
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
    if (p.includes('GENERAL') || p.includes('CONVENIO')) return 'General';
    return prog.trim();
  }

  function mapConcepto(prog, mod) {
    const p = (prog || '').toUpperCase();
    const m = (mod || '').toUpperCase();
    if (p.includes('CONVENIO') || m.includes('CONVENIO')) return 'Convenio Interinstitucional';
    if (m.includes('CETIFICADO') || m.includes('CERTIFICADO')) return 'Certificado Modular';
    if (p.includes('TITULACION') || m.includes('TITULO') || m.includes('TITULACIÓN')) return 'Titulación';
    if (m.includes('MODULO  II') || m.includes('MODULO II') || m.includes('MODULO 2')) return 'Módulo II';
    if (m.includes('MODULO I Y II') || m.includes('MODULO  I-II') || m.includes('MODULO I-II') || m.includes('I Y') || m.includes('1 Y 2')) return 'Módulo 1 y Módulo 2';
    if (m.includes('MODULO') || m.includes('MOD')) return 'Módulo I';
    if (m.includes('MATRICULA') || m.includes('MATRÍCULA')) return 'Matrícula';
    return m || 'Matrícula';
  }

  function mapTurno(t) {
    if (!t) return 'Mañana';
    const s = t.toUpperCase().trim();
    if (s.includes('TARDE')) return 'Tarde';
    if (s.includes('NOCHE')) return 'Noche';
    if (s.includes('VIRTUAL')) return 'Virtual';
    if (s.includes('SABADO') || s.includes('SÁBADO')) return 'Sábado';
    return 'Mañana';
  }

  function assignDocente(carrera, turno) {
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
    return 'PAREDES FELICIANO, Eloy Valerio';
  }

  function assignGrupo(carrera, turno) {
    if (!carrera || carrera === 'Anulado') return 'Anulado';
    if (carrera === 'General') return 'General';
    if (carrera === 'Mecánica de Motos') return 'Mecánica de Motos - Turno Mañana';
    if (carrera === 'Mecánica Automotriz') return 'Mecánica Automotriz - Turno Tarde';
    if (carrera === 'Electricidad y Electrónica') return 'Electricidad y Electrónica - Turno Tarde';
    if (carrera === 'Carpintería Metálica') return 'Carpintería Metálica - Turno Tarde';
    return `${carrera} - Turno ${turno}`;
  }

  const recs = [];
  for (let i = 4; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
    const num = parseInt(r[0], 10);
    if (isNaN(num) || num < 601 || num > 852) continue;

    const nombreRaw = String(r[2] || '').trim();
    if (!nombreRaw) continue;

    const progRaw = String(r[3] || '').trim();
    const montoRaw = r[4];
    const modRaw = String(r[5] || '').trim();
    const turnoRaw = String(r[6] || '').trim();
    const dniRaw = r[7] !== undefined && r[7] !== null ? String(r[7]).trim() : '';
    const celRaw = r[8] !== undefined && r[8] !== null ? String(r[8]).trim() : '';
    const obsRaw = String(r[9] || '').trim();

    const isAnulado = nombreRaw.toUpperCase().includes('ANULADO') ||
                      progRaw.toUpperCase().includes('ANULADO') ||
                      modRaw.toUpperCase().includes('ANULADO') ||
                      ['ANULADO', 'NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(nombreRaw.toUpperCase());

    const carrera = isAnulado ? 'Anulado' : mapProgramaToCarrera(progRaw);
    const monto = isAnulado ? 0 : (parseFloat(montoRaw) || 0);
    const fecha = parseDate(r[1]);
    const concepto = isAnulado ? 'Anulado' : mapConcepto(progRaw, modRaw);
    const comprobante = String(num).padStart(7, '0');
    const turno = mapTurno(turnoRaw);
    const estado = isAnulado ? 'Anulado' : 'Pagado';
    const encargado = isAnulado ? 'N/A' : assignDocente(carrera, turno);
    const grupo = assignGrupo(carrera, turno);
    const rol = isAnulado ? 'Anulado' : (nombreRaw.toUpperCase().includes('POLITECNICO') ? 'Institución' : 'Estudiante');
    const notas = isAnulado ? 'Anulado' : (obsRaw ? (concepto ? `${concepto} - ${obsRaw}` : obsRaw) : concepto);

    recs.push({
      num,
      comprobante,
      fecha,
      nombre: nombreRaw,
      carrera,
      concepto,
      monto,
      turno,
      dni: dniRaw,
      cel: celRaw,
      obs: obsRaw,
      estado,
      encargado,
      grupo,
      notas,
      isAnulado,
      rol,
      modRaw
    });
  }

  // Reconciliar movimientos limpiamente con las 252 boletas exactas del Excel oficial (601-852)
  db.prepare('DELETE FROM abonos').run();
  db.prepare('DELETE FROM movimientos').run();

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

  for (const r of recs) {
    insertMov.run(
      r.fecha, r.estado, r.rol, r.nombre, r.carrera, r.concepto, r.monto,
      r.monto, r.monto, r.comprobante, r.notas,
      r.grupo, r.encargado, r.dni, r.turno
    );
  }

  // Reconciliar estudiantes directamente con los 247 registros de estudiantes del Excel (sin colapsar repetidos)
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

  db.prepare("DELETE FROM deudas_estudiantes WHERE nombre LIKE '%ANULADO%' OR nombre LIKE '%Yenifer Apaza%' OR nombre LIKE '%Demo%'").run();

  const totalRecaudado = recs.reduce((a, b) => a + (b.estado === 'Pagado' ? b.monto : 0), 0);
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
  `).run(totalRecaudado, totalRecaudado, recs.length, estValidos.length);

  db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('anio_activo', '2026')").run();
  db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('correlativo_inicio', '000601')").run();

  const movCount = db.prepare('SELECT count(*) as c FROM movimientos').get().c;
  const estCount = db.prepare('SELECT count(*) as c FROM estudiantes').get().c;
  const sumIng = db.prepare("SELECT sum(monto) as s FROM movimientos WHERE tipo='Ingreso' AND estado='Pagado'").get().s;
  const anuladosCount = db.prepare("SELECT count(*) as c FROM movimientos WHERE estado='Anulado'").get().c;
  console.log(`Movimientos: ${movCount} | Estudiantes: ${estCount} | Ingresos: S/. ${sumIng} | Anulados: ${anuladosCount}`);
}

syncDatabase('caja_institucional.db', '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
if (fs.existsSync('demo/caja_demo.db')) {
  syncDatabase('demo/caja_demo.db', '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
}
