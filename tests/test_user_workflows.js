const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'caja_institucional.db');

function request(method, pathUrl, body = null) {
    return new Promise((resolve, reject) => {
        const u = new URL('http://127.0.0.1:5000' + pathUrl);
        const req = http.request({
            hostname: u.hostname,
            port: u.port,
            path: u.pathname + u.search,
            method: method,
            headers: body ? { 'Content-Type': 'application/json' } : {}
        }, res => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => {
                let json = null;
                try { json = JSON.parse(data); } catch (e) {}
                resolve({ status: res.statusCode, headers: res.headers, body: data, json });
            });
        });
        req.on('error', reject);
        if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
        req.end();
    });
}

async function runUserWorkflowTests() {
    console.log('========================================================================');
    console.log('  👤 SUITE DE PRUEBAS DE USUARIO Y FLUJOS OPERATIVOS END-TO-END         ');
    console.log('========================================================================\n');

    let passed = 0;
    let failed = 0;
    let testStudentId = null;
    let testMovimientoId = null;

    function assertTest(name, condition, details = '') {
        if (condition) {
            console.log(`  ✔ [PASÓ] ${name}`);
            passed++;
        } else {
            console.error(`  ❌ [FALLÓ] ${name}: ${details}`);
            failed++;
        }
    }

    try {
        // -------------------------------------------------------------
        // Flujo 1: Acceso al Dashboard y Estadísticas
        // -------------------------------------------------------------
        console.log('📌 FLUJO 1: Consulta del Dashboard y Métricas de Caja:');
        const rStats = await request('GET', '/api/stats');
        assertTest('Carga exitosa de métricas generales (GET /api/stats)', 
            rStats.status === 200 && rStats.json && rStats.json.total_ingresos !== undefined,
            `Status: ${rStats.status}`);

        // -------------------------------------------------------------
        // Flujo 2: Consulta de Catálogos de Grupos y Docentes
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 2: Visualización de Catálogos (Grupos y Docentes):');
        const rGrupos = await request('GET', '/api/grupos');
        assertTest('Carga de 13 grupos formativos oficiales', 
            rGrupos.status === 200 && Array.isArray(rGrupos.json) && rGrupos.json.length >= 13,
            `Grupos encontrados: ${rGrupos.json ? rGrupos.json.length : 0}`);

        const rDocentes = await request('GET', '/api/docentes');
        assertTest('Carga de nómina de docentes', 
            rDocentes.status === 200 && Array.isArray(rDocentes.json) && rDocentes.json.length > 0,
            `Docentes encontrados: ${rDocentes.json ? rDocentes.json.length : 0}`);

        // -------------------------------------------------------------
        // Flujo 3: Búsqueda y Filtrado de Estudiantes
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 3: Búsqueda de Alumnos por Nombre y DNI:');
        const rSearch = await request('GET', '/api/estudiantes?search=Julio');
        assertTest('Búsqueda por texto con resultados válidos', 
            rSearch.status === 200 && Array.isArray(rSearch.json) && rSearch.json.length > 0,
            `Resultados: ${rSearch.json ? rSearch.json.length : 0}`);

        // -------------------------------------------------------------
        // Flujo 4: Registro de Nuevo Estudiante con Emisión de Recibo
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 4: Registro de Alumno y Emisión de Recibo en Vivo:');
        const nuevoPayload = {
            dni: "77889900",
            nombre: "USUARIO TEST FLUJO AUTOMATICO",
            telefono: "987654321",
            carrera: "Computación",
            turno: "Noche",
            fecha: "2026-11-15",
            monto: 150.00,
            concepto: "Módulo I",
            notas: "Inscripción regular con recibo oficial"
        };

        const rNuevoEst = await request('POST', '/api/estudiantes/nuevo-con-recibo', nuevoPayload);
        assertTest('Emisión de nuevo recibo y registro simultáneo de estudiante', 
            rNuevoEst.status === 200 && rNuevoEst.json && rNuevoEst.json.success,
            `Mensaje: ${rNuevoEst.json ? rNuevoEst.json.error || rNuevoEst.json.message : 'N/A'}`);

        if (rNuevoEst.json && rNuevoEst.json.movimiento_id) {
            testMovimientoId = rNuevoEst.json.movimiento_id;
            testStudentId = rNuevoEst.json.estudiante_id;
        }

        // -------------------------------------------------------------
        // Flujo 5: Verificación del Comprobante Generado
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 5: Carga y Verificación de Datos en Comprobante Oficial:');
        const db = new DatabaseSync(DB_PATH);
        const movCreado = db.prepare("SELECT * FROM movimientos WHERE id = ?").get(testMovimientoId);
        assertTest('Comprobante generado con correlativo oficial de 7 dígitos', 
            movCreado && movCreado.comprobante && movCreado.comprobante.length >= 7,
            `Comprobante: ${movCreado ? movCreado.comprobante : 'N/A'}`);

        assertTest('Monto asignado correctamente a Aporte por Mantenimiento (S/ 150.00)', 
            movCreado && Number(movCreado.monto) === 150,
            `Monto: ${movCreado ? movCreado.monto : 'N/A'}`);
        db.close();

        // -------------------------------------------------------------
        // Flujo 6: Actualización de Fecha de Emisión del Comprobante
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 6: Cambio y Sincronización de Fecha de Emisión:');
        const rFecha = await request('PUT', `/api/movimientos/${testMovimientoId}/fecha`, { fecha: "2026-11-20" });
        assertTest('Actualización de fecha de emisión (PUT /api/movimientos/:id/fecha)', 
            rFecha.status === 200 && rFecha.json && rFecha.json.success,
            `Respuesta: ${JSON.stringify(rFecha.json)}`);

        // -------------------------------------------------------------
        // Flujo 7: Reasignación de Grupo del Estudiante
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 7: Reasignación de Grupo del Estudiante:');
        const rEditEst = await request('POST', `/api/estudiantes/${testStudentId}/editar`, { grupo: "G02 Computación" });
        assertTest('Reasignación exitosa de grupo para el estudiante', 
            rEditEst.status === 200 && rEditEst.json && rEditEst.json.success,
            `Respuesta: ${JSON.stringify(rEditEst.json)}`);

        // -------------------------------------------------------------
        // Flujo 8: Creación y Consulta de Respaldos
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 8: Gestión de Respaldos Institucionales:');
        const rGenBackup = await request('POST', '/api/backups/crear', { motivo: 'Prueba_Usuario_Automatica' });
        assertTest('Generación de paquete de respaldo ZIP (BD + Excel)', 
            rGenBackup.status === 200 && rGenBackup.json && rGenBackup.json.success,
            `Respuesta: ${JSON.stringify(rGenBackup.json)}`);

        const rListBackups = await request('GET', '/api/backups');
        assertTest('Consulta de lista de copias de seguridad activas', 
            rListBackups.status === 200 && Array.isArray(rListBackups.json) && rListBackups.json.length > 0,
            `Cantidad de respaldos: ${rListBackups.json ? rListBackups.json.length : 0}`);

        // -------------------------------------------------------------
        // Flujo 9: Descarga de Versiones del Respaldo (DB y Excel)
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 9: Descarga de Archivos de Auditoría (DB y Excel):');
        const rDownDb = await request('GET', '/api/backups/descargar-version/db');
        assertTest('Descarga de base de datos SQLite (.db)', 
            rDownDb.status === 200 && rDownDb.body.length > 1000,
            `Bytes descargados: ${rDownDb.body.length}`);

        const rDownXlsx = await request('GET', '/api/backups/descargar-version/excel');
        assertTest('Descarga de libro contable Excel (.xlsx)', 
            rDownXlsx.status === 200 && rDownXlsx.body.length > 1000,
            `Bytes descargados: ${rDownXlsx.body.length}`);

        // -------------------------------------------------------------
        // Flujo 11: Nuevo Estudiante + Múltiples Conceptos Oficiales (Boleta Dual)
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 11: Alta de Nuevo Estudiante con Multi-Selección y Auto-Refresco:');
        let nuevoEstMov1Id = null;
        let nuevoEstMov2Id = null;
        let nuevoEstId = null;
        const dniNuevoFlujo = '77889911';
        const nombreNuevoFlujo = 'ALUMNO TEST FLUJO COMPLETO QA';
        const rNuevoEstF11 = await request('POST', '/api/movimientos', {
            modo_estudiante: 'nuevo',
            tipo: 'Ingreso',
            estado: 'Pagado',
            rol: 'Estudiante',
            nombre: nombreNuevoFlujo,
            dni: dniNuevoFlujo,
            telefono: '987654321',
            turno: 'Mañana',
            grupo: 'General',
            encargado: 'General',
            carrera: 'Computación e Informática',
            concepto: 'Certificado Modular, Constancia de No Adeudo',
            monto: 130,
            monto_total: 130,
            monto_abonado: 130,
            fecha: '2026-11-20',
            metodo_pago: 'Efectivo',
            notas: 'Certificado Modular, Constancia de No Adeudo'
        });
        assertTest('Alta automática Nuevo Estudiante + Movimiento (POST /api/movimientos)',
            rNuevoEstF11.status === 200 && rNuevoEstF11.json && rNuevoEstF11.json.success,
            `Respuesta: ${JSON.stringify(rNuevoEstF11.json)}`);
        if (rNuevoEstF11.json && rNuevoEstF11.json.id) nuevoEstMov1Id = rNuevoEstF11.json.id;

        const rEstTrasNuevo = await request('GET', '/api/estudiantes');
        const listaTrasNuevo = Array.isArray(rEstTrasNuevo.json) ? rEstTrasNuevo.json : (rEstTrasNuevo.json?.estudiantes || []);
        const recienCreado = listaTrasNuevo.find(e => e.dni === dniNuevoFlujo || e.nombre === nombreNuevoFlujo);
        if (recienCreado) nuevoEstId = recienCreado.id;
        assertTest('Estudiante nuevo aparece automáticamente en nómina /api/estudiantes',
            Boolean(recienCreado && recienCreado.total_recibos >= 1),
            `Encontrado: ${recienCreado ? recienCreado.nombre : 'NO'}`);

        // -------------------------------------------------------------
        // Flujo 12: Segunda Boleta como Estudiante Continuante
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 12: Segunda Boleta como Estudiante Continuante (Conteo Recibos):');
        const rContEst = await request('POST', '/api/movimientos', {
            modo_estudiante: 'continuante',
            tipo: 'Ingreso',
            estado: 'Pagado',
            rol: 'Estudiante',
            nombre: nombreNuevoFlujo,
            dni: dniNuevoFlujo,
            telefono: '987654321',
            turno: 'Mañana',
            grupo: 'General',
            encargado: 'General',
            carrera: 'Computación e Informática',
            concepto: 'Título Técnico',
            monto: 80,
            monto_total: 80,
            monto_abonado: 80,
            fecha: '2026-11-21',
            metodo_pago: 'Yape',
            notas: 'Título Técnico'
        });
        assertTest('Emisión de segunda boleta para continuante',
            rContEst.status === 200 && rContEst.json && rContEst.json.success,
            `Respuesta: ${JSON.stringify(rContEst.json)}`);
        if (rContEst.json && rContEst.json.id) nuevoEstMov2Id = rContEst.json.id;

        const rEstTrasCont = await request('GET', '/api/estudiantes');
        const listaTrasCont = Array.isArray(rEstTrasCont.json) ? rEstTrasCont.json : (rEstTrasCont.json?.estudiantes || []);
        const mismosDni = listaTrasCont.filter(e => e.dni === dniNuevoFlujo);
        const objCont = mismosDni[0];
        assertTest('Marcado automático es_continuante y conteo total_recibos === 2',
            Boolean(objCont && objCont.es_continuante && objCont.total_recibos === 2),
            `es_continuante=${objCont?.es_continuante}, total_recibos=${objCont?.total_recibos}, filasMismoDni=${mismosDni.length}`);

        // -------------------------------------------------------------
        // Flujo 13: Auditoría de Excel Dinámico, Sin Duplicados y Reglas Oficiales
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 13: Diseño Excel Dinámico, Fórmulas, Fechas y Nulos:');
        const AdmZip = require('adm-zip');
        const XLSX = require('xlsx');
        const path = require('path');
        const fs = require('fs');
        const excelPathQA = path.join(__dirname, '..', 'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx');
        assertTest('Archivo Excel actualizado existe en disco', fs.existsSync(excelPathQA), excelPathQA);
        const zipQA = new AdmZip(excelPathQA);
        const tableEntries = zipQA.getEntries().map(e => e.entryName).filter(n => n.startsWith('xl/tables/'));
        assertTest('Excel contiene tablas nativas dinámicas (xl/tables/table*.xml)',
            tableEntries.length >= 4,
            `Tablas detectadas: ${tableEntries.join(', ')}`);

        const wbQA = XLSX.readFile(excelPathQA);
        const resSheet = wbQA.Sheets['RESUMEN'];
        const formulaCells = Object.keys(resSheet || {}).filter(k => resSheet[k] && resSheet[k].f);
        assertTest('Hoja RESUMEN contiene fórmulas dinámicas SUMIFS / COUNTA / SUM',
            formulaCells.length >= 10 && resSheet['B8']?.f?.includes('SUMIFS'),
            `Fórmulas detectadas: ${formulaCells.length} (B8=${resSheet['B8']?.f || 'N/A'})`);

        const cajaRowsQA = XLSX.utils.sheet_to_json(wbQA.Sheets['CAJA_DIARIO'] || {});
        const rpRowsQA = XLSX.utils.sheet_to_json(wbQA.Sheets['RECURSOS_PROPIOS'] || {}, { range: 1 });
        const row668QA = rpRowsQA.find(r => String(r.__EMPTY) === '668');
        assertTest('Boletas en blanco no jalan DNI/Celular de otros registros (0000668)',
            Boolean(row668QA && (!row668QA.__EMPTY_7 || String(row668QA.__EMPTY_7).trim() === '')),
            `DNI 0000668 = "${row668QA?.__EMPTY_7 || ''}"`);

        const contDatesOk = [
            ['0000607', '2026-02-24'],
            ['0000651', '2026-03-23'],
            ['0000812', '2026-10-12'],
            ['0000824', '2026-10-27']
        ].every(([comp, fEsperada]) => {
            const m = cajaRowsQA.find(x => String(x['N° Comprobante / Recibo']) === comp);
            return m && m.Fecha === fEsperada;
        });
        assertTest('Boletas sin fecha heredan exactamente la fecha de continuación anterior',
            contDatesOk,
            'Verificadas 0000607, 0000651, 0000812 y 0000824');

        const dupTextQA = cajaRowsQA.filter(r => /M[oó]dulo\s+1\s+y\s+M[oó]dulo\s+2.*M[oó]dulo\s+1/i.test(JSON.stringify(r)));
        assertTest('Sin repetición de textos Módulo 1 / carrera en tabla de Excel',
            dupTextQA.length === 0,
            `Filas duplicadas encontradas: ${dupTextQA.length}`);

        // -------------------------------------------------------------
        // Flujo 10: Limpieza Segura de Datos de Prueba
        // -------------------------------------------------------------
        console.log('\n📌 FLUJO 10: Limpieza de Registro de Prueba:');
        if (nuevoEstMov2Id) {
            await request('DELETE', `/api/movimientos/${nuevoEstMov2Id}`);
        }
        if (nuevoEstMov1Id) {
            await request('DELETE', `/api/movimientos/${nuevoEstMov1Id}`);
        }
        if (nuevoEstId && nuevoEstId !== testStudentId) {
            await request('DELETE', `/api/estudiantes/${nuevoEstId}`);
        }
        if (testMovimientoId) {
            const rDelMov = await request('DELETE', `/api/movimientos/${testMovimientoId}`);
            assertTest('Eliminación controlada del movimiento de prueba', 
                rDelMov.status === 200 && rDelMov.json && rDelMov.json.success,
                `Respuesta: ${JSON.stringify(rDelMov.json)}`);
        }

        if (testStudentId) {
            const rDelEst = await request('DELETE', `/api/estudiantes/${testStudentId}`);
            assertTest('Depuración del estudiante temporal de la BD y sincronización de Excel', 
                rDelEst.status === 200 && rDelEst.json && rDelEst.json.success,
                `Respuesta: ${JSON.stringify(rDelEst.json)}`);
        }

    } catch (e) {
        console.error('Error durante la ejecución del flujo de usuario:', e);
        failed++;
    }

    console.log('\n========================================================================');
    console.log(`  RESUMEN: ${passed} pruebas pasadas, ${failed} pruebas falladas`);
    console.log('========================================================================\n');

    if (failed > 0) {
        process.exit(1);
    }
}

runUserWorkflowTests().catch(err => {
    console.error('Error fatal:', err);
    process.exit(1);
});
