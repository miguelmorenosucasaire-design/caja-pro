const http = require('http');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const AdmZip = require('adm-zip');
const XLSX = require('xlsx');

function reqHttp(port, method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
        const opts = {
            hostname: '127.0.0.1',
            port,
            path: urlPath,
            method,
            headers: {}
        };
        let payload = null;
        if (body !== null) {
            payload = JSON.stringify(body);
            opts.headers['Content-Type'] = 'application/json';
            opts.headers['Content-Length'] = Buffer.byteLength(payload);
        }
        const req = http.request(opts, res => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const raw = Buffer.concat(chunks).toString('utf8');
                let json = null;
                try { json = JSON.parse(raw); } catch (e) {}
                resolve({ status: res.statusCode, json, raw });
            });
        });
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });
}

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
    if (cond) {
        console.log(`  ✔ [PASS] ${name}`);
        passed++;
    } else {
        console.error(`  ❌ [FAIL] ${name}${detail ? ' -> ' + detail : ''}`);
        failed++;
    }
}

async function run() {
    console.log('\n========================================================================');
    console.log('  🛡️  SUITE EXHAUSTIVA: MULTI-AÑO, ANTI-CORRUPCIÓN, CONTINUANTES Y BUGS');
    console.log('========================================================================\n');

    // -----------------------------------------------------------------
    // PARTE 1: PRODUCCIÓN (5000) — CONTINUANTES, FICHA Y ANTI-CORRUPCIÓN
    // -----------------------------------------------------------------
    console.log('📌 PARTE 1: Producción (Puerto 5000) — Padrón 247, Continuantes Únicos y Ficha:');

    const rAllEst = await reqHttp(5000, 'GET', '/api/estudiantes');
    const allEst = Array.isArray(rAllEst.json) ? rAllEst.json : [];
    check('Todos los estudiantes (general) devuelve exactamente los 247 registros del Excel',
        allEst.length === 247, `Obtenidos: ${allEst.length}`);

    const rContEst = await reqHttp(5000, 'GET', '/api/estudiantes?estado=continuantes');
    const contEst = Array.isArray(rContEst.json) ? rContEst.json : [];
    const seenContNames = new Set();
    let contDups = 0;
    for (const c of contEst) {
        const k = (c.nombre || '').toLowerCase().trim();
        if (seenContNames.has(k)) contDups++;
        seenContNames.add(k);
    }
    check('Filtro Continuantes devuelve personas únicas sin repetir tarjetas duplicadas',
        contEst.length > 10 && contEst.length < 97 && contDups === 0,
        `Total=${contEst.length}, Duplicados=${contDups}`);

    const arminda = allEst.find(e => (e.nombre || '').toLowerCase().includes('arminda ramirez apaza'));
    check('Arminda Ramirez Apaza encontrada en nómina con es_continuante === true',
        Boolean(arminda && arminda.es_continuante && arminda.total_recibos >= 2),
        JSON.stringify(arminda ? { id: arminda.id, total_recibos: arminda.total_recibos } : null));

    if (arminda) {
        const rDet = await reqHttp(5000, 'GET', `/api/estudiantes/${arminda.id}/detalle`);
        const det = rDet.json || {};
        const comps = (det.movimientos || []).map(m => m.comprobante).filter(Boolean);
        check('Ver Ficha (/detalle) trae ambas boletas en Detalle de Cuotas y Compromisos (0000826 y 0000668)',
            comps.includes('0000826') && comps.includes('0000668') && Number(det.total_pagado) === 300,
            `Comprobantes=${JSON.stringify(comps)}, total_pagado=${det.total_pagado}`);
    }

    // Blindaje anti-corrupción contra payloads inválidos en Producción
    const rDel2026Post = await reqHttp(5000, 'POST', '/api/sistema/anios/eliminar/2026');
    const rDel2026Del = await reqHttp(5000, 'DELETE', '/api/sistema/anios/2026');
    check('Bloqueo estricto impide eliminar año principal 2026 (POST y DELETE retornan 400)',
        rDel2026Post.status === 400 && rDel2026Del.status === 400,
        `POST=${rDel2026Post.status}, DELETE=${rDel2026Del.status}`);

    const rCambBad = await reqHttp(5000, 'POST', '/api/sistema/cambiar-anio-activo', { anio: '2099' });
    const rCambGarbage = await reqHttp(5000, 'POST', '/api/sistema/cambiar-anio-activo', { anio: '2027abc' });
    check('Rechazo de cambio a año inexistente o corrupto sin alterar configuracion (404 / 400)',
        rCambBad.status === 404 && rCambGarbage.status === 400,
        `2099=${rCambBad.status}, 2027abc=${rCambGarbage.status}`);

    const rAperBad = await reqHttp(5000, 'POST', '/api/sistema/apertura-anio', { anio: '1850' });
    const rAperSql = await reqHttp(5000, 'POST', '/api/sistema/apertura-anio', { anio: '2027; DROP TABLE' });
    check('Rechazo de apertura con año fuera de rango o inyección SQL (400)',
        rAperBad.status === 400 && rAperSql.status === 400,
        `1850=${rAperBad.status}, SQLi=${rAperSql.status}`);

    const rCierreBad = await reqHttp(5000, 'POST', '/api/sistema/cierre-anual', { anio: '2098' });
    check('Rechazo de cierre anual sobre año inexistente (404)',
        rCierreBad.status === 404, `status=${rCierreBad.status}`);

    const rCfgCheck = await reqHttp(5000, 'GET', '/api/sistema/anios');
    check('Año activo en Producción permanece intacto en 2026 tras intentos de corrupción',
        rCfgCheck.json && String(rCfgCheck.json.anio_activo) === '2026',
        `anio_activo=${rCfgCheck.json?.anio_activo}`);

    // -----------------------------------------------------------------
    // PARTE 2: ENTORNO DEMO AISLADO (5050) — CICLO MULTI-AÑO REAL 2027 & 2028
    // -----------------------------------------------------------------
    console.log('\n📌 PARTE 2: Entorno Demo (Puerto 5050) — Apertura 2027/2028, Boletas, Cierre y Limpieza:');

    // Limpiar cualquier residuo previo de 2027/2028 en demo si existiera
    await reqHttp(5050, 'POST', '/api/sistema/anios/eliminar/2027');
    await reqHttp(5050, 'POST', '/api/sistema/anios/eliminar/2028');

    const rBaseDemoStats = await reqHttp(5050, 'GET', '/api/stats?year=2026');
    const rBaseDemoEst = await reqHttp(5050, 'GET', '/api/estudiantes');
    const rBaseDemoProx = await reqHttp(5050, 'GET', '/api/movimientos/proximo-comprobante?anio=2026');
    const baseDemoIng = Number(rBaseDemoStats.json?.total_ingresos || 0);
    const baseDemoSaldo = Number(rBaseDemoStats.json?.saldo_actual || 0);
    const baseDemoEstCount = Array.isArray(rBaseDemoEst.json) ? rBaseDemoEst.json.length : 0;
    const baseDemoProx = rBaseDemoProx.json?.proximo_comprobante;

    // 1. Aperturar 2027 con transferencia de saldo de 2026 y correlativo 000001
    const rAper2027 = await reqHttp(5050, 'POST', '/api/sistema/apertura-anio', {
        anio: 2027,
        correlativo_inicio: '000001',
        transferir_saldo: true,
        notas: 'Prueba integral apertura 2027'
    });
    check('Apertura de año 2027 con transferencia de saldo y correlativo 000001',
        rAper2027.status === 200 && rAper2027.json?.success && Number(rAper2027.json.saldo_inicial) === baseDemoSaldo,
        JSON.stringify(rAper2027.json));

    // Re-aperturar 2027 no debe duplicar el movimiento de transferencia APER-2027-0001
    await reqHttp(5050, 'POST', '/api/sistema/apertura-anio', {
        anio: 2027,
        correlativo_inicio: '000001',
        transferir_saldo: true
    });
    const rMovs2027Pre = await reqHttp(5050, 'GET', '/api/movimientos?anio=2027');
    const aperRows = (rMovs2027Pre.json || []).filter(m => String(m.comprobante || '').startsWith('APER-2027'));
    check('Idempotencia: re-aperturar 2027 no duplica saldo transferido APER-2027-0001',
        aperRows.length === 1, `APER count=${aperRows.length}`);

    // 2. Próximo correlativo en 2027 debe ser 0000001 (ignorando 2026 y APER-2027-0001)
    const rProx2027 = await reqHttp(5050, 'GET', '/api/movimientos/proximo-comprobante?anio=2027');
    check('Correlativo independiente para 2027 inicia en 0000001',
        rProx2027.json?.proximo_comprobante === '0000001',
        `proximo=${rProx2027.json?.proximo_comprobante}`);

    // 3. Emitir boleta a un estudiante NUEVO en 2027 y verificar correlativo siguiente (0000002)
    const rEmit2027_1 = await reqHttp(5050, 'POST', '/api/movimientos', {
        modo_estudiante: 'nuevo',
        tipo: 'Ingreso',
        estado: 'Pagado',
        rol: 'Estudiante',
        nombre: 'ESTUDIANTE QA ANIO 2027',
        dni: '71112233',
        telefono: '999000111',
        turno: 'Tarde',
        grupo: 'General',
        carrera: 'Computación e Informática',
        concepto: 'Certificado Modular',
        monto: 150,
        monto_total: 150,
        monto_abonado: 150,
        fecha: '2027-03-10',
        anio: 2027,
        metodo_pago: 'Efectivo',
        notas: 'Certificado Modular'
    });
    check('Emisión de primera boleta 2027 recibe correlativo 0000001',
        rEmit2027_1.status === 200 && rEmit2027_1.json?.comprobante === '0000001',
        JSON.stringify(rEmit2027_1.json));

    const rProx2027_2 = await reqHttp(5050, 'GET', '/api/movimientos/proximo-comprobante?anio=2027');
    check('Correlativo 2027 avanza automáticamente a 0000002 sin mezclar con 2026',
        rProx2027_2.json?.proximo_comprobante === '0000002',
        `proximo=${rProx2027_2.json?.proximo_comprobante}`);

    // 4. Estadísticas aisladas por año: 2026 intacto, 2027 suma baseDemoSaldo + 150
    const rStats2026 = await reqHttp(5050, 'GET', '/api/stats?year=2026');
    const rStats2027 = await reqHttp(5050, 'GET', '/api/stats?year=2027');
    check(`Aislamiento financiero: 2026 intacto en S/. ${baseDemoIng} y 2027 suma S/. ${baseDemoSaldo + 150}`,
        Number(rStats2026.json?.total_ingresos) === baseDemoIng && Number(rStats2027.json?.total_ingresos) === (baseDemoSaldo + 150),
        `2026=${rStats2026.json?.total_ingresos}, 2027=${rStats2027.json?.total_ingresos}`);

    // 5. Cambiar año activo entre 2026 y 2027 y validar respuesta de /api/sistema/cambiar-anio-activo
    const rSwitchBack26 = await reqHttp(5050, 'POST', '/api/sistema/cambiar-anio-activo', { anio: '2026' });
    check(`Cambio de año activo de regreso a 2026 restaura próximo correlativo ${baseDemoProx}`,
        rSwitchBack26.json?.success && rSwitchBack26.json?.proximo_comprobante === baseDemoProx,
        JSON.stringify(rSwitchBack26.json));

    // 6. Cierre anual de 2027: genera ZIP + DB + JSON + Excel filtrado únicamente a 2027 con tablas dinámicas
    const rCierre2027 = await reqHttp(5050, 'POST', '/api/sistema/cierre-anual', { anio: 2027, notas: 'Cierre QA 2027' });
    check('Cierre anual 2027 exitoso con ZIP y SHA-256 generados',
        rCierre2027.status === 200 && rCierre2027.json?.success && Boolean(rCierre2027.json.sha256_zip),
        JSON.stringify(rCierre2027.json));

    if (rCierre2027.json?.archivo_excel) {
        const xlCierrePath = path.join(__dirname, '..', 'demo', 'backups', 'cierres_anuales', rCierre2027.json.archivo_excel);
        const wbCierre = XLSX.readFile(xlCierrePath);
        const cajaCierre = XLSX.utils.sheet_to_json(wbCierre.Sheets['CAJA_DIARIO'] || {});
        const solo2027 = cajaCierre.every(r => String(r.Fecha || '').startsWith('2027'));
        const zipCierre = new AdmZip(xlCierrePath);
        const hasTablesCierre = zipCierre.getEntries().some(e => e.entryName.startsWith('xl/tables/'));
        check('Excel de Cierre Anual 2027 filtra solo operaciones de 2027 y mantiene tablas dinámicas',
            cajaCierre.length === 2 && solo2027 && hasTablesCierre,
            `rows=${cajaCierre.length}, solo2027=${solo2027}, hasTables=${hasTablesCierre}`);
    }

    // 7. Aperturar 2028 también (simulación multi-año futuro)
    const rAper2028 = await reqHttp(5050, 'POST', '/api/sistema/apertura-anio', {
        anio: 2028,
        correlativo_inicio: '000001',
        transferir_saldo: false
    });
    check('Apertura de año futuro 2028 sin transferencia de saldo',
        rAper2028.status === 200 && rAper2028.json?.success && Number(rAper2028.json.saldo_inicial) === 0,
        JSON.stringify(rAper2028.json));

    // 8. Eliminar 2027 y 2028 en Demo y verificar cero huérfanos en 2026
    const rDel2027 = await reqHttp(5050, 'POST', '/api/sistema/anios/eliminar/2027');
    const rDel2028 = await reqHttp(5050, 'POST', '/api/sistema/anios/eliminar/2028');
    check('Eliminación limpia de años secundarios 2027 y 2028',
        rDel2027.json?.success && rDel2028.json?.success,
        `2027=${rDel2027.json?.success}, 2028=${rDel2028.json?.success}`);

    const rDemoEstAfter = await reqHttp(5050, 'GET', '/api/estudiantes');
    const rDemoStatsAfter = await reqHttp(5050, 'GET', '/api/stats?year=2026');
    const demoEsts = Array.isArray(rDemoEstAfter.json) ? rDemoEstAfter.json : [];
    const demoDb = new DatabaseSync(path.join(__dirname, '..', 'demo', 'caja_demo.db'));
    const demoIntegrity = demoDb.prepare('PRAGMA integrity_check').get();
    demoDb.close();

    check(`Demo regresa al 100% intacto tras ciclo Multi-Año (${baseDemoEstCount} estudiantes, S/. ${baseDemoIng}, PRAGMA ok)`,
        demoEsts.length === baseDemoEstCount && Number(rDemoStatsAfter.json?.total_ingresos) === baseDemoIng && demoIntegrity.integrity_check === 'ok',
        `Ests=${demoEsts.length}, Ingresos=${rDemoStatsAfter.json?.total_ingresos}, DB=${demoIntegrity.integrity_check}`);

    // Verificar también sintaxis limpia de todos los <script> del frontend templates/index.html
    const htmlFront = fs.readFileSync(path.join(__dirname, '..', 'templates', 'index.html'), 'utf8');
    const scripts = [...htmlFront.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).filter(s => s.trim().length > 0);
    let scriptErrors = 0;
    for (const s of scripts) {
        try { new Function(s); } catch (e) { scriptErrors++; console.error('JS Syntax Error:', e.message); }
    }
    check('Frontend templates/index.html libre de errores de sintaxis JS',
        scriptErrors === 0 && scripts.length > 0, `Scripts=${scripts.length}, Errors=${scriptErrors}`);

    console.log('\n========================================================================');
    console.log(`  RESUMEN MULTI-AÑO Y CALIDAD: ${passed} / ${passed + failed} PRUEBAS SUPERADAS`);
    console.log('========================================================================\n');

    if (failed > 0) process.exit(1);
}

run().catch(e => {
    console.error('Error fatal:', e);
    process.exit(1);
});
