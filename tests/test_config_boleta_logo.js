const http = require('http');
const fs = require('fs');
const path = require('path');

function reqHttp(port, method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
        const opts = { hostname: '127.0.0.1', port, path: urlPath, method, headers: {} };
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
    console.log('  🎨 TEST DE CONFIGURACIÓN EDITABLE DE BOLETA, LOGO E IDENTIDAD');
    console.log('========================================================================\n');

    // 1. Verificar defaults en /api/configuracion (Producción 5000)
    const rInit = await reqHttp(5000, 'GET', '/api/configuracion');
    const initCfg = rInit.json || {};
    check('GET /api/configuracion incluye claves nuevas de Boleta e Identidad',
        Boolean(initCfg.nombre_corto_sidebar && initCfg.botones_boleta_json && initCfg.cuadros_boleta_json),
        Object.keys(initCfg).join(', '));

    const botonesInit = JSON.parse(initCfg.botones_boleta_json || '[]');
    const cuadrosInit = JSON.parse(initCfg.cuadros_boleta_json || '{}');
    check('Configuración inicial trae los 19 botones (7 frecuentes + 12 oficiales)',
        botonesInit.length === 19, `Cantidad=${botonesInit.length}`);
    check('Configuración de cuadritos incluye mod1..mod7, constancia, fut y otros',
        Boolean(cuadrosInit.mod1 && cuadrosInit.mod7 && cuadrosInit.constancia && cuadrosInit.fut),
        Object.keys(cuadrosInit).join(', '));

    // 2. Probar guardado completo en DEMO aislado (5050):
    //    - Nuevo botón + precio + autoCuadro
    //    - Eliminación de un botón
    //    - Precio en cuadrito mod1 y constancia
    //    - Cambio de logo (Data URL), nombre institución, UGEL, ciudad
    const rDemoAntes = await reqHttp(5050, 'GET', '/api/configuracion');
    const cfgOriginalDemo = rDemoAntes.json || {};
    const btnsDemo = JSON.parse(cfgOriginalDemo.botones_boleta_json || '[]');
    const cuadrosDemo = JSON.parse(cfgOriginalDemo.cuadros_boleta_json || '{}');

    const btnsMod = btnsDemo.filter(b => b.id !== 'btn_silabo');
    btnsMod.push({
        id: 'btn_qa_custom',
        label: 'Derecho de Titulación Express',
        concepto: 'Derecho de Titulación Express',
        precio: 95,
        categoria: 'oficial',
        color: 'emerald',
        autoCuadro: 'constancia'
    });
    const cuadrosMod = {
        ...cuadrosDemo,
        mod1: { label: 'Módulo I', precio: 110 },
        constancia: { label: '2.- Constancia Especial QA', precio: 35 }
    };
    const fakeLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    const rSaveDemo = await reqHttp(5050, 'POST', '/api/configuracion', {
        nombre_corto_sidebar: 'CETPRO_DEMO_QA',
        subtitulo_sidebar: 'Caja Institucional v3',
        nombre_institucion: 'INSTITUTO SUPERIOR SAN MARCOS QA',
        ugel_boleta: 'UGEL Puno',
        ie_boleta: 'I.E. Técnico San Marcos QA',
        ciudad_boleta: 'Puno',
        sigla_escudo_boleta: 'IESTP',
        lema_escudo_boleta: '“SAN MARCOS”',
        logo_personalizado: fakeLogo,
        botones_boleta_json: JSON.stringify(btnsMod),
        cuadros_boleta_json: JSON.stringify(cuadrosMod)
    });
    check('POST /api/configuracion guarda logo, identidad, nuevo botón, eliminación y precios de cuadritos',
        rSaveDemo.status === 200 && rSaveDemo.json?.success, JSON.stringify(rSaveDemo.json));

    const rDemoDespues = await reqHttp(5050, 'GET', '/api/configuracion');
    const cfgDespues = rDemoDespues.json || {};
    const btnsDespues = JSON.parse(cfgDespues.botones_boleta_json || '[]');
    const cuadrosDespues = JSON.parse(cfgDespues.cuadros_boleta_json || '{}');

    check('Persistencia en SQLite de identidad + logo personalizado para otra institución',
        cfgDespues.nombre_corto_sidebar === 'CETPRO_DEMO_QA' &&
        cfgDespues.ie_boleta === 'I.E. Técnico San Marcos QA' &&
        cfgDespues.ciudad_boleta === 'Puno' &&
        cfgDespues.logo_personalizado === fakeLogo,
        JSON.stringify({ nom: cfgDespues.nombre_corto_sidebar, ciudad: cfgDespues.ciudad_boleta }));

    check('Persistencia de botón añadido (S/ 95, autoCuadro constancia) y botón eliminado',
        btnsDespues.some(b => b.id === 'btn_qa_custom' && b.precio === 95 && b.autoCuadro === 'constancia') &&
        !btnsDespues.some(b => b.id === 'btn_silabo'),
        `Total botones=${btnsDespues.length}`);

    check('Persistencia de precios y etiquetas en cuadritos oficiales',
        cuadrosDespues.mod1?.precio === 110 && cuadrosDespues.constancia?.precio === 35 &&
        cuadrosDespues.constancia?.label === '2.- Constancia Especial QA',
        JSON.stringify({ mod1: cuadrosDespues.mod1, constancia: cuadrosDespues.constancia }));

    // Restaurar Demo al estado original
    await reqHttp(5050, 'POST', '/api/configuracion', {
        nombre_corto_sidebar: cfgOriginalDemo.nombre_corto_sidebar || 'CEPRO_MICAELA',
        subtitulo_sidebar: cfgOriginalDemo.subtitulo_sidebar || 'Gestión de Caja 2.0',
        nombre_institucion: cfgOriginalDemo.nombre_institucion || 'CETPRO SAN MIGUEL · MICAELA BASTIDAS PUYUCAMA',
        ugel_boleta: cfgOriginalDemo.ugel_boleta || 'Unidad de Gestión Educativa Local San Román',
        ie_boleta: cfgOriginalDemo.ie_boleta || 'Institución Educativa CETPRO Micaela Bastidas',
        ciudad_boleta: cfgOriginalDemo.ciudad_boleta || 'Juliaca',
        sigla_escudo_boleta: cfgOriginalDemo.sigla_escudo_boleta || 'CETPRO',
        lema_escudo_boleta: cfgOriginalDemo.lema_escudo_boleta || '“MICAELA BASTIDAS”',
        logo_personalizado: cfgOriginalDemo.logo_personalizado || '',
        botones_boleta_json: cfgOriginalDemo.botones_boleta_json,
        cuadros_boleta_json: cfgOriginalDemo.cuadros_boleta_json
    });

    // 3. Verificar elementos en templates/index.html
    const html = fs.readFileSync(path.join(__dirname, '..', 'templates', 'index.html'), 'utf8');
    check('Sub-secciones en Configuración presentes (Sistema/Logo, Boleta y Académico)',
        html.includes('filtrarSubSeccionConfig') && html.includes('cfg-bloque-boleta') && html.includes('alSubirNuevoLogoInstitucional'));
    check('Lógica de auto-cálculo y auto-marcado conectada a botones y cuadritos',
        html.includes('_recalcularMontoDesdeSeleccion') && html.includes('renderizarBotonesConceptosModal'));

    console.log('\n========================================================================');
    console.log(`  RESUMEN CONFIGURACIÓN BOLETA & LOGO: ${passed} / ${passed + failed} PRUEBAS SUPERADAS`);
    console.log('========================================================================\n');

    if (failed > 0) process.exit(1);
}

run().catch(err => {
    console.error('Error fatal:', err);
    process.exit(1);
});
