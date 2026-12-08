const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const JSON_PATH = path.join(ROOT, '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json');

const DATE_CONTINUATIONS = {
  '0000607': '2026-02-24', // Continuación de 0000606
  '0000651': '2026-03-23', // Continuación de 0000650
  '0000812': '2026-10-12', // Continuación de 0000811
  '0000824': '2026-10-27'  // Continuación de 0000823
};

function normalizeCarrera(rawProg, isAnulado) {
  if (isAnulado) return 'Anulado';
  const p = String(rawProg || '').toUpperCase().trim();
  if (p.includes('CONVENIO')) return 'General';
  if (p.includes('COMPUTACION')) return 'Computación e Informática';
  if (p.includes('PELUQUERIA')) return 'Peluquería y Barbería';
  if (p.includes('CORTE')) return 'Corte y Ensamblaje';
  if (p.includes('MOTOS')) return 'Mecánica de Motos';
  if (p.includes('AUTOMOT')) return 'Mecánica Automotriz';
  if (p.includes('ELECTRON')) return 'Electricidad y Electrónica';
  if (p.includes('SISTEMAS ELECTRICOS')) return 'Mantenimiento de Sistemas Eléctricos';
  if (p.includes('CARPINTERIA METALICA') || p.includes('METALICA')) return 'Carpintería Metálica';
  if (p.includes('CARPINTERIA')) return 'Carpintería';
  return rawProg ? String(rawProg).trim() : '';
}

function normalizeTurno(rawTurno) {
  const t = String(rawTurno || '').trim().toUpperCase();
  if (!t) return '';
  if (t.includes('MAÑANA') || t.includes('MANANA')) return 'Mañana';
  if (t.includes('TARDE')) return 'Tarde';
  if (t.includes('NOCHE')) return 'Noche';
  if (t.includes('VIRTUAL')) return 'Virtual';
  if (t.includes('SABADO') || t.includes('SÁBADO')) return 'Sábado';
  return String(rawTurno).trim();
}

function assignGrupo(carrera, turno) {
  if (!carrera || carrera === 'Anulado') return '';
  if (carrera === 'General') return 'General';
  const t = turno || 'Tarde';
  return `${carrera} - Turno ${t}`;
}

function normalizeNombre(rawName) {
  const s = String(rawName || '').trim();
  if (!s) return '';
  if (s.includes(',') && !s.toUpperCase().includes('ANULADO') && !s.toUpperCase().includes('I.E.S.')) {
    const parts = s.split(',').map(x => x.trim()).filter(Boolean);
    if (parts.length === 2) {
      const toTitle = str => str.toLowerCase().replace(/(?:^|\s)\S/g, a => a.toUpperCase());
      return `${toTitle(parts[1])} ${toTitle(parts[0])}`.replace(/\s+/g, ' ').trim();
    }
  }
  return s;
}

function normalizeConcepto(rawMod, rawProg) {
  const m = String(rawMod || '').toUpperCase().trim();
  const p = String(rawProg || '').toUpperCase().trim();
  if (p.includes('CONVENIO')) return 'Convenio Interinstitucional';
  if (m.includes('TITUL') || p.includes('TITULACION')) return 'Titulación';
  if (m.includes('I-II') || m.includes('I Y II') || m.includes('1 Y 2')) return 'Módulo 1 y Módulo 2';
  if (m.includes('MODULO') && m.includes('II')) return 'Módulo II';
  if (m.includes('MODULO')) return 'Módulo I';
  if (m.includes('CONSTANCIA')) return 'Constancia de Estudios';
  if (m.includes('CERTIFICADO')) return 'Certificado Modular';
  if (m.includes('FUT')) return 'FUT';
  return rawMod ? String(rawMod).trim() : '';
}

function main() {
  const rawJson = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const isArray = Array.isArray(rawJson);
  const rows = isArray ? rawJson : Object.values(rawJson);

  // Actualizar fechas de continuación en JSON
  let prevFecha = '2026-01-19';
  for (const r of rows) {
    const comp = String(r.numero_recibo || '').padStart(7, '0');
    if (DATE_CONTINUATIONS[comp]) {
      r.fecha = DATE_CONTINUATIONS[comp];
    } else if (!r.fecha || r.fecha === 'N/A') {
      r.fecha = prevFecha;
    }
    prevFecha = r.fecha;
  }
  fs.writeFileSync(JSON_PATH, JSON.stringify(isArray ? rows : rawJson, null, 2), 'utf8');

  const dbs = [
    path.join(ROOT, 'caja_institucional.db'),
    path.join(ROOT, 'demo', 'caja_demo.db')
  ];

  for (const dbPath of dbs) {
    if (!fs.existsSync(dbPath)) continue;
    const db = new DatabaseSync(dbPath);
    try {
      const updMov = db.prepare(`
        UPDATE movimientos
        SET fecha = ?, dni = ?, turno = ?, notas = ?, concepto = ?
        WHERE comprobante = ?
      `);
      const updMovAnulado = db.prepare(`
        UPDATE movimientos
        SET fecha = ?, nombre = ?, dni = '', carrera = 'Anulado', grupo = '', turno = '', concepto = 'Anulado', monto = 0, monto_total = 0, estado = 'Anulado', rol = 'Anulado', notas = 'Anulado'
        WHERE comprobante = ?
      `);
      const updEst = db.prepare(`
        UPDATE estudiantes
        SET dni = ?, telefono = ?, turno = ?, carrera = ?, grupo = ?, notas = ?
        WHERE codigo = ?
      `);

      db.exec('BEGIN TRANSACTION');
      try {
        for (const r of rows) {
          const comp = String(r.numero_recibo || '').padStart(7, '0');
          const numInt = parseInt(comp, 10);
          const estCode = `EST-${String(numInt).padStart(6, '0')}`;
          const rawNom = String(r.apellidos_nombres || '').trim();
          const isAnulado = rawNom.toUpperCase().includes('ANULADO') ||
                            rawNom.toUpperCase().includes('NO EXISTE') ||
                            rawNom.toUpperCase().includes('EN BLANCO') ||
                            String(r.programa_estudio || '').toUpperCase().includes('ANULADO');

          const fecha = r.fecha;
          const dni = r.dni ? String(r.dni).trim() : '';
          const tel = r.celular ? String(r.celular).trim() : '';
          const turno = normalizeTurno(r.turno);
          const obs = r.observacion ? String(r.observacion).trim() : '';

          if (isAnulado) {
            let nomFinal = rawNom;
            if (comp === '0000706') nomFinal = 'Yenifer Apaza Callisaca (ANULADO)';
            else if (comp === '0000651') nomFinal = 'NO EXISTE BOLETA (ANULADO)';
            else if (comp === '0000812') nomFinal = 'Sin Registro (En Blanco) (ANULADO)';
            else nomFinal = 'ANULADO';
            updMovAnulado.run(fecha, nomFinal, comp);
            continue;
          }

          const carrera = normalizeCarrera(r.programa_estudio, false);
          const grupo = assignGrupo(carrera, turno);
          const concepto = normalizeConcepto(r.modulo, r.programa_estudio);

          updMov.run(fecha, dni, turno, obs, concepto, comp);
          if (!String(r.programa_estudio || '').toUpperCase().includes('CONVENIO')) {
            updEst.run(dni, tel, turno, carrera, grupo, obs, estCode);
          }
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const movSum = db.prepare("SELECT COUNT(*) c, SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END) s FROM movimientos").get();
      const estCnt = db.prepare('SELECT COUNT(*) c FROM estudiantes').get();
      const checkDates = db.prepare("SELECT comprobante, fecha FROM movimientos WHERE comprobante IN ('0000607','0000651','0000812','0000824') ORDER BY comprobante").all();
      console.log(`[SYNC OK] ${path.basename(dbPath)} -> movs=${movSum.c}, sumIng=${movSum.s}, ests=${estCnt.c}`);
      console.log('   Fechas de continuación:', checkDates);
    } finally {
      db.close();
    }
  }
}

main();
