const XLSX = require('xlsx');
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const db = new DatabaseSync('caja_institucional.db');
const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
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
  if (m.includes('MODULO I Y II') || m.includes('MODULO  I-II') || m.includes('MODULO I-II') || m.includes('I Y') || m.includes('1 Y 2')) return 'Módulo I y Módulo 2';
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
  return 'Mañana';
}

function assignDocente(carrera, turno) {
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

const recs = [];
for (let i = 4; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r[0] === undefined || r[0] === null || r[0] === '') continue;
  const num = parseInt(r[0], 10);
  if (isNaN(num) || num < 601 || num > 852) continue;

  const nombreRaw = String(r[2] || '').trim();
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
  const grupo = isAnulado ? 'Anulado' : `${carrera} - Turno ${turno}`;
  const notas = obsRaw ? `${concepto} (${carrera}) - ${obsRaw}` : `${concepto} (${carrera})`;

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
    isConvenio: progRaw.toUpperCase().includes('GENERAL') || modRaw.toUpperCase().includes('CONVENIO')
  });
}

console.log('Processed records count:', recs.length);
const totalIngresos = recs.reduce((a, b) => a + (b.estado === 'Pagado' ? b.monto : 0), 0);
console.log('Total ingresos pagados:', totalIngresos);
console.log('Total anulados:', recs.filter(r => r.isAnulado).length);
console.log('Total valid students:', recs.filter(r => !r.isAnulado && !r.isConvenio).length);
