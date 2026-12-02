const fs = require('fs');

// --- 1. UPDATE SERVER.JS ---
let serverCode = fs.readFileSync('server.js', 'utf8');

// Helper replacement for correlativo calculation in server.js
const targetCorrelativo1 = `        if (pathname === '/api/movimientos/proximo-comprobante' && method === 'GET') {
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const nextNro = ((rowMax && rowMax.max_nro) ? rowMax.max_nro : 810) + 1;`;

const replacementCorrelativo1 = `        if (pathname === '/api/movimientos/proximo-comprobante' && method === 'GET') {
            const cfgInicio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'correlativo_inicio'").get();
            const inicioNum = (cfgInicio && cfgInicio.valor) ? parseInt(String(cfgInicio.valor).replace(/\\D/g, ''), 10) : 0;
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const maxActual = (rowMax && rowMax.max_nro) ? rowMax.max_nro : 0;
            const nextNro = Math.max(maxActual, (inicioNum ? inicioNum - 1 : 841)) + 1;`;

if (serverCode.includes(targetCorrelativo1)) {
    serverCode = serverCode.replace(targetCorrelativo1, replacementCorrelativo1);
    console.log('✔ server.js: proximo-comprobante updated with configuracion correlativo_inicio');
} else {
    console.log('⚠ server.js: targetCorrelativo1 not found');
}

const targetCorrelativo2 = `            let comprobante = (data.comprobante || '').trim();
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const nextNro = ((rowMax && rowMax.max_nro) ? rowMax.max_nro : 807) + 1;`;

const replacementCorrelativo2 = `            let comprobante = (data.comprobante || '').trim();
            const cfgInicio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'correlativo_inicio'").get();
            const inicioNum = (cfgInicio && cfgInicio.valor) ? parseInt(String(cfgInicio.valor).replace(/\\D/g, ''), 10) : 0;
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const maxActual = (rowMax && rowMax.max_nro) ? rowMax.max_nro : 0;
            const nextNro = Math.max(maxActual, (inicioNum ? inicioNum - 1 : 841)) + 1;`;

if (serverCode.includes(targetCorrelativo2)) {
    serverCode = serverCode.replace(targetCorrelativo2, replacementCorrelativo2);
    console.log('✔ server.js: POST /api/movimientos updated with configuracion correlativo_inicio');
} else {
    console.log('⚠ server.js: targetCorrelativo2 not found');
}

const targetCorrelativo3 = `            // 1. Obtener siguiente número correlativo de comprobante
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const nextNro = ((rowMax && rowMax.max_nro) ? rowMax.max_nro : 807) + 1;`;

const replacementCorrelativo3 = `            // 1. Obtener siguiente número correlativo de comprobante
            const cfgInicio = db.prepare("SELECT valor FROM configuracion WHERE clave = 'correlativo_inicio'").get();
            const inicioNum = (cfgInicio && cfgInicio.valor) ? parseInt(String(cfgInicio.valor).replace(/\\D/g, ''), 10) : 0;
            const rowMax = db.prepare("SELECT MAX(CAST(REPLACE(REPLACE(comprobante, 'N°', ''), ' ', '') AS INTEGER)) as max_nro FROM movimientos WHERE comprobante IS NOT NULL").get();
            const maxActual = (rowMax && rowMax.max_nro) ? rowMax.max_nro : 0;
            const nextNro = Math.max(maxActual, (inicioNum ? inicioNum - 1 : 841)) + 1;`;

if (serverCode.includes(targetCorrelativo3)) {
    serverCode = serverCode.replace(targetCorrelativo3, replacementCorrelativo3);
    console.log('✔ server.js: POST /api/estudiantes/nuevo-con-boleta updated with configuracion correlativo_inicio');
} else {
    console.log('⚠ server.js: targetCorrelativo3 not found');
}

fs.writeFileSync('server.js', serverCode, 'utf8');
console.log('Finished updating server.js');
