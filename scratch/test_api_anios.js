async function testEndpoints() {
    const fetch = globalThis.fetch;
    console.log('1. Testing GET /api/sistema/anios...');
    const resAnios = await fetch('http://127.0.0.1:5000/api/sistema/anios');
    console.log('Status /api/sistema/anios:', resAnios.status);
    const dataAnios = await resAnios.json();
    console.log('Data anios:', JSON.stringify(dataAnios, null, 2));

    console.log('\n2. Testing POST /api/sistema/cierre-anual (dry run with test)...');
    const resCierre = await fetch('http://127.0.0.1:5000/api/sistema/cierre-anual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anio: 2026, notas: 'Cierre anual de prueba automatizada' })
    });
    console.log('Status /api/sistema/cierre-anual:', resCierre.status);
    const dataCierre = await resCierre.json();
    console.log('Cierre response:', dataCierre);

    console.log('\n3. Re-testing GET /api/sistema/anios after closure...');
    const resAnios2 = await fetch('http://127.0.0.1:5000/api/sistema/anios');
    const dataAnios2 = await resAnios2.json();
    console.log('Data anios post-cierre:', dataAnios2.anios);
    console.log('Archivos cierre:', dataAnios2.archivos_cierre);

    console.log('\n4. Testing POST /api/sistema/apertura-anio (2027)...');
    const resApertura = await fetch('http://127.0.0.1:5000/api/sistema/apertura-anio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anio: 2027, transferir_saldo: false, notas: 'Apertura de prueba año lectivo 2027' })
    });
    console.log('Status /api/sistema/apertura-anio:', resApertura.status);
    const dataApertura = await resApertura.json();
    console.log('Apertura response:', dataApertura);

    console.log('\n5. Re-testing GET /api/sistema/anios with 2026 and 2027...');
    const resAnios3 = await fetch('http://127.0.0.1:5000/api/sistema/anios');
    const dataAnios3 = await resAnios3.json();
    console.log('Years list:', dataAnios3.anios);

    console.log('\n6. Restoring 2026 to ACTIVO and cleaning test 2027 row...');
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync('caja_institucional.db');
    db.prepare("UPDATE anios_lectivos SET estado = 'ACTIVO', fecha_cierre = NULL, backup_archivo = NULL WHERE anio = 2026").run();
    db.prepare("DELETE FROM anios_lectivos WHERE anio = 2027").run();
    db.prepare("UPDATE configuracion SET valor = '2026' WHERE clave = 'anio_activo'").run();
    console.log('DB restored cleanly to 2026 active state!');
}

testEndpoints().catch(console.error);
