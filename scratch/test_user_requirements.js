const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');

function assert(condition, msg) {
    if (!condition) {
        console.error(`❌ FAILED: ${msg}`);
        process.exit(1);
    }
    console.log(`✔ PASS: ${msg}`);
}

console.log('--- VERIFICANDO REQUERIMIENTOS DEL USUARIO ---');

// 1. Emitir Boleta con Boleta al Costado
assert(html.includes('Emitir Boleta Oficial y Recibo al Estudiante'), 'Título del modal configurado para Emitir Boleta Oficial y Recibo');
assert(html.includes('Boleta en Vivo al Costado'), 'Badge de Boleta en Vivo al Costado presente');
assert(html.includes('abrirModalEmitirBoleta'), 'Función abrirModalEmitirBoleta integrada');

// 2. Des-duplicación de Registrar en Caja
assert(html.includes('id="modal-caja-chica-directo"'), 'Modal dedicado modal-caja-chica-directo existe');
assert(html.includes('abrirModalCajaChicaDirecto'), 'Función abrirModalCajaChicaDirecto integrada');
assert(html.includes('guardarMovimientoCajaChicaDirecto'), 'Función guardarMovimientoCajaChicaDirecto integrada');

// 3. Botones rápidos de conceptos (Foto 3)
const conceptos = [
    '+ Módulo 1 y Módulo 2',
    '+ Módulo I',
    '+ Módulo II',
    '+ Módulos I y II',
    '+ Módulo III',
    '+ Módulo IV',
    '+ Certificado',
    '+ Constancia',
    '+ FUT',
    '+ Aporte',
    '+ Pensión',
    '+ Cuota Deuda'
];
conceptos.forEach(c => {
    assert(html.includes(c), `Botón rápido de concepto "${c}" presente`);
});

// 4. Colores en DNI y Celular en la Boleta
assert(html.includes('text-rose-600 font-extrabold">DNI:</span> <span id="modal-boleta-dni"'), 'DNI en color rojo vivo en Boleta Original');
assert(html.includes('text-emerald-600 font-extrabold">Cel:</span> <span id="modal-boleta-telefono"'), 'Celular en color verde esmeralda en Boleta Original');
assert(html.includes('text-blue-700 font-extrabold">DNI:</span> <span id="copia-modal-boleta-dni"'), 'DNI en color azul en Boleta Copia');
assert(html.includes('text-indigo-600 font-extrabold">Cel:</span> <span id="copia-modal-boleta-telefono"'), 'Celular en color índigo/azul en Boleta Copia');

// 5. Cero botones de WhatsApp
assert(!html.includes('fa-whatsapp'), 'Ningún ícono de WhatsApp');
assert(!html.includes('enviarBoletaModalPorWhatsApp'), 'Ninguna función enviarBoletaModalPorWhatsApp');
assert(!html.includes('enviarWhatsAppEstudianteDirecto'), 'Ninguna función enviarWhatsAppEstudianteDirecto');

// 6. Selección de profesor y turno con check
assert(html.includes('id="form-grupo-profesor"'), 'Selector de Grupo por Docente y Especialidad presente');
assert(html.includes('name="check-turno-profesor-modal"'), 'Opciones de Turno en que trabaja el profesor (check) presentes');

console.log('========================================================');
console.log('🎉 TODOS LOS REQUERIMIENTOS DEL USUARIO VERIFICADOS AL 100%');
console.log('========================================================');
