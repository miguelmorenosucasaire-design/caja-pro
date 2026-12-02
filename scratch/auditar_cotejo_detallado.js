const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const XLSX = require('xlsx');

// Función para convertir fecha Excel o string a YYYY-MM-DD o 'N/A'
function parseExcelDate(val) {
    if (val === undefined || val === null || val === '' || val === 'N/A' || val === 'null') {
        return 'N/A';
    }
    if (typeof val === 'number') {
        // Excel epoch date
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
        if (parts.length === 3) {
            if (parts[2].length === 4) {
                return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
        }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        return s;
    }
    return s || 'N/A';
}

function normalizeName(n) {
    if (!n) return '';
    return n.toUpperCase()
        .replace(/,/g, ' ')
        .replace(/\s+/g, ' ')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function main() {
    const wb = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx');
    const ws = wb.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

    const excelList = [];
    for (let i = 4; i < rows.length; i++) {
        const r = rows[i];
        if (!r || r.length === 0 || r[0] === undefined || r[0] === null || r[0] === '') continue;
        const num = parseInt(r[0], 10);
        if (isNaN(num)) continue;
        if (!r[2] || !String(r[2]).trim()) continue; // Omitir talonarios en blanco futuros

        excelList.push({
            num: num,
            comprobante: String(num).padStart(7, '0'),
            fecha: parseExcelDate(r[1]),
            nombreOriginal: r[2] ? String(r[2]).trim() : '',
            programa: r[3] ? String(r[3]).trim() : '',
            monto: r[4] !== undefined && r[4] !== null && r[4] !== '' ? parseFloat(r[4]) : 0,
            modulo: r[5] ? String(r[5]).trim() : '',
            turno: r[6] ? String(r[6]).trim() : '',
            dni: r[7] ? String(r[7]).trim() : '',
            celular: r[8] ? String(r[8]).trim() : '',
            observaciones: r[9] ? String(r[9]).trim() : ''
        });
    }

    console.log(`=== AUDITORÍA COTEJO EXCEL OFICIAL VS SISTEMA SQLITE ===`);
    console.log(`- Recibos analizados en Excel: ${excelList.length}`);
    const sumaExcel = excelList.reduce((acc, x) => acc + x.monto, 0);
    console.log(`- Recaudación total en Excel: S/. ${sumaExcel.toFixed(2)}`);

    const db = new DatabaseSync('caja_institucional.db');
    const dbMovs = db.prepare("SELECT * FROM movimientos ORDER BY id ASC").all();
    console.log(`- Movimientos en base de datos: ${dbMovs.length}`);
    const sumaDb = dbMovs.filter(m => m.tipo === 'Ingreso' && m.estado === 'Pagado').reduce((acc, x) => acc + (x.monto || 0), 0);
    console.log(`- Recaudación total en DB: S/. ${sumaDb.toFixed(2)}`);

    let exactMatches = 0;
    let fieldDiscrepancies = [];
    let missingInDb = [];

    excelList.forEach(ex => {
        const match = dbMovs.find(m => parseInt(m.comprobante.replace(/\D/g, ''), 10) === ex.num);
        if (!match) {
            missingInDb.push(ex.comprobante);
            return;
        }

        const issues = [];
        // Monto
        if (Math.abs(match.monto - ex.monto) > 0.001) {
            issues.push(`Monto mismatch: Excel=${ex.monto}, DB=${match.monto}`);
        }
        // Fecha
        const normDbFecha = match.fecha || 'N/A';
        const normExFecha = ex.fecha || 'N/A';
        if (normDbFecha !== normExFecha) {
            issues.push(`Fecha mismatch: Excel=${normExFecha}, DB=${normDbFecha}`);
        }
        // DNI (si viene en Excel, debe coincidir o estar en DB)
        if (ex.dni && match.dni && ex.dni !== match.dni) {
            issues.push(`DNI mismatch: Excel=${ex.dni}, DB=${match.dni}`);
        }
        // Celular
        if (ex.celular && match.telefono && ex.celular !== match.telefono) {
            issues.push(`Celular mismatch: Excel=${ex.celular}, DB=${match.telefono}`);
        }

        if (issues.length > 0) {
            fieldDiscrepancies.push({ comprobante: ex.comprobante, issues });
        } else {
            exactMatches++;
        }
    });

    console.log(`- Coincidencias exactas comprobadas: ${exactMatches} / ${excelList.length}`);
    console.log(`- Recibos faltantes en DB: ${missingInDb.length}`);
    console.log(`- Discrepancias de campo encontradas: ${fieldDiscrepancies.length}`);

    if (fieldDiscrepancies.length > 0) {
        console.log(`Detalle de discrepancias (primeras 15):`);
        console.log(JSON.stringify(fieldDiscrepancies.slice(0, 15), null, 2));
    }

    // Comprobar si hay movimientos en DB que NO están en Excel
    const extraInDb = dbMovs.filter(m => {
        const num = parseInt((m.comprobante || '').replace(/\D/g, ''), 10);
        return !excelList.some(ex => ex.num === num);
    });
    console.log(`- Movimientos extra en DB que no están en Excel: ${extraInDb.length}`);
    if (extraInDb.length > 0) {
        console.log('Movimientos extra:', extraInDb.map(m => ({ id: m.id, comprobante: m.comprobante, nombre: m.nombre, monto: m.monto })));
    }
}

main();
