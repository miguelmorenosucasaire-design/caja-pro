const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

const headers = rows[3];
console.log('Headers:', headers);

const excelRecibos = [];
for (let i = 4; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0 || r[0] === undefined || r[0] === null || r[0] === '') continue;
    const num = String(r[0]).trim();
    if (isNaN(parseInt(num, 10))) continue;
    excelRecibos.push({
        num: parseInt(num, 10),
        comprobante: String(num).padStart(7, '0'),
        fecha: r[1] ? String(r[1]).trim() : 'N/A',
        nombre: r[2] ? String(r[2]).trim() : '',
        programa: r[3] ? String(r[3]).trim() : '',
        monto: r[4] !== undefined && r[4] !== null && r[4] !== '' ? Number(r[4]) : 0,
        modulo: r[5] ? String(r[5]).trim() : '',
        turno: r[6] ? String(r[6]).trim() : '',
        dni: r[7] ? String(r[7]).trim() : '',
        celular: r[8] ? String(r[8]).trim() : '',
        observaciones: r[9] ? String(r[9]).trim() : ''
    });
}

console.log('Total recibos validos en Excel:', excelRecibos.length);
const totalExcelMonto = excelRecibos.reduce((a, b) => a + b.monto, 0);
console.log('Suma total monto Excel: S/.', totalExcelMonto.toFixed(2));

const db = new DatabaseSync('caja_institucional.db');
const dbMovs = db.prepare('SELECT * FROM movimientos ORDER BY id ASC').all();
console.log('Total movimientos en DB:', dbMovs.length);
const totalDbMonto = dbMovs.filter(m => m.tipo === 'Ingreso' && m.estado === 'Pagado').reduce((a, b) => a + (b.monto || 0), 0);
console.log('Suma total monto DB: S/.', totalDbMonto.toFixed(2));

let diffs = [];
excelRecibos.forEach(ex => {
    const match = dbMovs.find(m => parseInt(m.comprobante, 10) === ex.num);
    if (!match) {
        diffs.push({ tipo: 'FALTA_EN_DB', comprobante: ex.comprobante, ex });
    } else {
        const d = [];
        if (Number(match.monto) !== Number(ex.monto)) d.push(`monto (DB: ${match.monto} vs EX: ${ex.monto})`);
        if (match.fecha !== ex.fecha) d.push(`fecha (DB: ${match.fecha} vs EX: ${ex.fecha})`);
        
        // normalizar nombres
        const normDbNom = (match.nombre || '').toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
        const normExNom = (ex.nombre || '').toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
        if (normDbNom !== normExNom && !normDbNom.includes(normExNom) && !normExNom.includes(normDbNom)) {
            d.push(`nombre (DB: '${match.nombre}' vs EX: '${ex.nombre}')`);
        }
        if (d.length > 0) {
            diffs.push({ tipo: 'DISCREPANCIA', comprobante: ex.comprobante, detalles: d });
        }
    }
});

console.log('Total discrepancias encontradas en movimientos:', diffs.length);
if (diffs.length > 0) {
    console.log('Discrepancias detalladas:', JSON.stringify(diffs, null, 2));
}

// Ahora verificar estudiantes
const dbEstudiantes = db.prepare('SELECT * FROM estudiantes ORDER BY id ASC').all();
console.log('Total estudiantes en DB:', dbEstudiantes.length);

// Alumnos únicos en Excel con DNI o nombre
const uniqueEstExcel = new Map();
excelRecibos.forEach(r => {
    if (r.nombre && !['ANULADO', 'NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(r.nombre.toUpperCase())) {
        const key = r.dni ? r.dni : r.nombre.toUpperCase().trim();
        if (!uniqueEstExcel.has(key)) {
            uniqueEstExcel.set(key, {
                nombre: r.nombre,
                dni: r.dni,
                celular: r.celular,
                carrera: r.programa,
                turno: r.turno
            });
        }
    }
});
console.log('Total estudiantes unicos identificados en Excel:', uniqueEstExcel.size);

