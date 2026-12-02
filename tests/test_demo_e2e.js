const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEMO_PORT = 5055;
const BASE_URL = `http://127.0.0.1:${DEMO_PORT}`;

function sha256File(filePath) {
    if (!fs.existsSync(filePath)) return null;
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function request(method, reqPath, body = null) {
    return new Promise((resolve, reject) => {
        const url = new URL(reqPath, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method,
            headers: {}
        };
        let payload = null;
        if (body !== null) {
            payload = JSON.stringify(body);
            options.headers['Content-Type'] = 'application/json';
            options.headers['Content-Length'] = Buffer.byteLength(payload);
        }

        const req = http.request(options, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                const text = buf.toString('utf8');
                let json = null;
                try {
                    json = JSON.parse(text);
                } catch (_) {}
                resolve({ status: res.statusCode, headers: res.headers, text, buf, json });
            });
        });
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });
}

async function waitForDemoServer(timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const r = await request('GET', '/api/demo/estado');
            if (r.status === 200 && r.json && r.json.is_demo === true) {
                return true;
            }
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('Tiempo de espera agotado iniciando el servidor Demo');
}

async function main() {
    console.log('========================================================================');
    console.log('  🧪 SUITE E2E DE VERSIÓN DEMO - EDUCAJA PRO');
    console.log('========================================================================\n');

    const prodDbPath = path.join(ROOT_DIR, 'caja_institucional.db');
    const prodUserExcel = path.join(ROOT_DIR, '23-OCT-_2026_INGRESO_100_.xlsx');
    const prodMasterExcel = path.join(ROOT_DIR, 'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx');

    const hashProdDbBefore = sha256File(prodDbPath);
    const hashProdUserExcelBefore = sha256File(prodUserExcel);
    const hashProdMasterExcelBefore = sha256File(prodMasterExcel);

    let passed = 0;
    let total = 0;
    function assert(cond, msg) {
        total++;
        if (cond) {
            console.log(`  ✔ [PASS] ${msg}`);
            passed++;
        } else {
            console.error(`  ❌ [FAIL] ${msg}`);
            throw new Error(`Fallo en prueba: ${msg}`);
        }
    }

    const child = spawn(process.execPath, [path.join(ROOT_DIR, 'server.js'), '--demo'], {
        cwd: ROOT_DIR,
        env: {
            ...process.env,
            DEMO_MODE: '1',
            PORT: String(DEMO_PORT),
            NO_AUTO_OPEN: '1'
        },
        stdio: ['ignore', 'pipe', 'pipe']
    });

    let stderrLog = '';
    child.stderr.on('data', (d) => { stderrLog += d.toString(); });

    try {
        await waitForDemoServer();
        assert(true, `Servidor Demo aislado levantado correctamente en puerto ${DEMO_PORT}`);

        // 1. Estado Demo
        const st = await request('GET', '/api/demo/estado');
        assert(st.status === 200 && st.json.is_demo === true, 'GET /api/demo/estado confirma MODO DEMO activo');
        assert(st.json.db_file === 'caja_demo.db', 'Base de datos apunta a caja_demo.db');
        assert(st.json.excel_file === 'CEPRO_Control_DEMO_ACTUALIZADO.xlsx', 'Excel apunta a CEPRO_Control_DEMO_ACTUALIZADO.xlsx');

        // 2. Reset limpio inicial
        const reset1 = await request('POST', '/api/demo/reset');
        assert(reset1.status === 200 && reset1.json.success === true, 'POST /api/demo/reset inicializa estado limpio');
        assert(reset1.json.summary.estudiantes === 16, 'Seed Demo contiene exactamente 16 estudiantes ficticios');
        assert(reset1.json.summary.deudores === 3, 'Seed Demo contiene exactamente 3 deudores activos');
        assert(reset1.json.summary.total_ingresos === 2120 && reset1.json.summary.total_egresos === 170, 'Balance inicial Demo exacto (S/ 2,120 Ingresos | S/ 170 Egresos)');

        // 3. UI contiene banner y guía demo
        const home = await request('GET', '/');
        assert(home.status === 200 && home.text.includes('id="banner-modo-demo"'), 'Interfaz HTML incluye banner de Modo Demo');
        assert(home.text.includes('id="modal-guia-demo"'), 'Interfaz HTML incluye modal de Guía de Pruebas Demo');

        // 4. Búsqueda por DNI ficticio
        const estSearch = await request('GET', '/api/estudiantes?search=90000001');
        assert(estSearch.status === 200 && Array.isArray(estSearch.json) && estSearch.json.length === 1, 'Búsqueda por DNI demo 90000001 encuentra 1 estudiante');
        assert(estSearch.json[0].nombre.includes('ALVAREZ QUISPE'), 'Estudiante demo encontrado coincide con DNI 90000001');

        // 5. Correlativo siguiente
        const nextComp = await request('GET', '/api/movimientos/proximo-comprobante');
        assert(nextComp.status === 200 && nextComp.json.proximo_comprobante === '0000018', 'Próximo comprobante secuencial Demo es 0000018');

        // 6. Emitir Boleta a Nuevo Estudiante Demo
        const nuevoEst = await request('POST', '/api/estudiantes/nuevo-con-recibo', {
            nombre: 'PRUEBA QA TESTER, Juan Demo',
            dni: '90008888',
            telefono: '999888777',
            carrera: 'Computación e Informática',
            turno: 'Tarde',
            docente: 'QUISPE FLORES, Carlos Demo',
            monto: 150,
            concepto: 'Aporte por Mantenimiento Módulo I',
            notas: 'Prueba automatizada E2E Demo'
        });
        assert(nuevoEst.status === 200 && nuevoEst.json.success === true, 'POST /api/estudiantes/nuevo-con-recibo registra nuevo alumno demo');
        assert(nuevoEst.json.comprobante === '0000018', 'Boleta emitida recibe correlativo exacto 0000018');

        // 7. Registrar Egreso en Caja Chica Demo
        const egreso = await request('POST', '/api/movimientos', {
            tipo: 'Egreso',
            estado: 'Pagado',
            rol: 'General',
            nombre: 'Papelería Demo QA',
            concepto: 'Compra de plumones de prueba',
            monto: 50,
            comprobante: 'EGR-DEMO-TEST',
            metodo_pago: 'Efectivo',
            carrera: 'General',
            grupo: 'General'
        });
        assert(egreso.status === 200 && egreso.json.success === true, 'POST /api/movimientos registra egreso de Caja Chica en Demo');

        // Verificar estadísticas actualizadas
        const stats = await request('GET', '/api/stats');
        assert(stats.status === 200 && stats.json.total_ingresos === 2270, `Ingresos actualizados a S/ 2270 (recibido: ${stats.json.total_ingresos})`);
        assert(stats.json.total_egresos === 220, `Egresos actualizados a S/ 220 (recibido: ${stats.json.total_egresos})`);
        assert(stats.json.saldo_actual === 2050, `Saldo actual actualizado a S/ 2050 (recibido: ${stats.json.saldo_actual})`);

        // 8. Pagar a un deudor Demo (flujo real con deuda_id en /api/movimientos)
        const deudores = await request('GET', '/api/deudores');
        assert(deudores.status === 200 && deudores.json.length === 3, 'GET /api/deudores retorna 3 deudores antes del pago');
        const primerDeudor = deudores.json[0];
        const pagoDeudor = await request('POST', '/api/movimientos', {
            tipo: 'Ingreso',
            estado: 'Pagado',
            rol: 'Estudiante',
            nombre: primerDeudor.nombre,
            dni: primerDeudor.dni,
            telefono: primerDeudor.telefono,
            carrera: primerDeudor.carrera,
            grupo: primerDeudor.grupo,
            concepto: 'Cobranza Cuota: ' + primerDeudor.concepto,
            monto: primerDeudor.monto_pendiente,
            metodo_pago: 'Efectivo',
            deuda_id: primerDeudor.deuda_id || primerDeudor.id
        });
        assert(pagoDeudor.status === 200 && pagoDeudor.json.success === true, 'POST /api/movimientos con deuda_id liquida deuda en Demo');
        const deudoresPost = await request('GET', '/api/deudores');
        assert(deudoresPost.json.length === 2, 'Lista de deudores pendientes baja a 2 tras liquidación');

        // 9. Exportar Excel Demo
        const excelRes = await request('GET', '/api/exportar/excel');
        assert(excelRes.status === 200 && excelRes.buf.length > 5000, 'GET /api/exportar/excel genera archivo .xlsx válido en Demo');
        assert((excelRes.headers['content-disposition'] || '').includes('CEPRO_Control_DEMO_ACTUALIZADO.xlsx'), 'Cabecera Content-Disposition usa nombre de Excel Demo');

        // 10. Crear respaldo Demo en demo/backups/
        const bkpRes = await request('POST', '/api/backups/crear');
        assert(bkpRes.status === 200 && bkpRes.json.success === true, 'POST /api/backups/crear genera snapshot en demo/backups/');
        const saludDemo = await request('GET', '/api/sistema/salud-integridad');
        assert(saludDemo.status === 200 && saludDemo.json.is_demo === true && saludDemo.json.respaldos.carpeta === 'demo/backups/', 'Salud del sistema reporta carpeta aislada demo/backups/');

        // 11. Reset final para dejar el entorno listo para el usuario
        const reset2 = await request('POST', '/api/demo/reset');
        assert(reset2.status === 200 && reset2.json.success === true && reset2.json.summary.estudiantes === 16, 'Reset final restaura Demo limpio para uso manual');

    } finally {
        child.kill('SIGTERM');
        await new Promise((r) => setTimeout(r, 400));
    }

    // 12. Verificar que Producción NO sufrió ninguna modificación
    const hashProdDbAfter = sha256File(prodDbPath);
    const hashProdUserExcelAfter = sha256File(prodUserExcel);
    const hashProdMasterExcelAfter = sha256File(prodMasterExcel);

    assert(hashProdDbBefore === hashProdDbAfter, 'Base de datos REAL (caja_institucional.db) 100% intacta (SHA-256 idéntico)');
    assert(hashProdUserExcelBefore === hashProdUserExcelAfter, 'Excel oficial del usuario (23-OCT-_2026_INGRESO_100_.xlsx) 100% intacto');
    assert(hashProdMasterExcelBefore === hashProdMasterExcelAfter, 'Excel maestro de producción 100% intacto');

    if (stderrLog.trim()) {
        console.warn('\n[STDERR del subproceso Demo]:\n', stderrLog);
    }

    console.log('\n========================================================================');
    console.log(`  🎉 PRUEBAS DEMO E2E COMPLETADAS: ${passed} / ${total} SUPERADAS (100%)`);
    console.log('========================================================================');
}

main().catch((err) => {
    console.error('\n❌ ERROR EN SUITE DEMO E2E:', err.message);
    process.exit(1);
});
