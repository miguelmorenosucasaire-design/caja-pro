const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');

const checks = [
    { name: 'modal-nuevo-movimiento exists', test: content.includes('id="modal-nuevo-movimiento"') },
    { name: 'Registrar Movimiento / Estudiante & Emisión Directa', test: content.includes('Registrar Movimiento / Estudiante & Emisión Directa') },
    { name: 'Boleta al Costado badge', test: content.includes('Boleta al Costado') },
    { name: 'modal-recibo-original exists', test: content.includes('id="modal-recibo-original"') },
    { name: 'modal-recibo-copia exists', test: content.includes('id="modal-recibo-copia"') },
    { name: 'btn-toggle-emitir-boleta-si exists', test: content.includes('id="btn-toggle-emitir-boleta-si"') },
    { name: 'btn-toggle-emitir-boleta-no exists', test: content.includes('id="btn-toggle-emitir-boleta-no"') },
    { name: 'form-comprobante directly visible', test: content.includes('id="form-comprobante"') },
    { name: 'form-dni directly visible', test: content.includes('id="form-dni"') },
    { name: 'form-telefono directly visible', test: content.includes('id="form-telefono"') },
    { name: 'form-turno directly visible', test: content.includes('id="form-turno"') },
    { name: 'Módulo 1 y Módulo 2 button exists', test: content.includes('Módulo 1 y Módulo 2') },
    { name: 'NO Módulo III button', test: !content.includes("setConceptoRapidoModal('Módulo III')") },
    { name: 'NO Módulo IV button', test: !content.includes("setConceptoRapidoModal('Módulo IV')") },
    { name: 'NO detalles-control-numerico-panel', test: !content.includes('ajustes-control-numerico-panel') },
    { name: 'guardarSoloBaseDatosModal exists', test: content.includes('function guardarSoloBaseDatosModal') },
    { name: 'guardarEImprimirDirectoModal exists', test: content.includes('function guardarEImprimirDirectoModal') },
    { name: 'imprimirBoletaModalDirecta exists', test: content.includes('function imprimirBoletaModalDirecta') },
    { name: 'abrirModalNuevoMovimiento exists', test: content.includes('function abrirModalNuevoMovimiento') },
    { name: 'seleccionarOpcionEmisionBoleta exists', test: content.includes('function seleccionarOpcionEmisionBoleta') },
    { name: 'actualizarBoletaModalEnVivo exists', test: content.includes('function actualizarBoletaModalEnVivo') }
];

console.log('=== VALIDATION CHECKS ===');
let allPass = true;
checks.forEach(c => {
    console.log(`${c.test ? '✅' : '❌'} ${c.name}`);
    if (!c.test) allPass = false;
});

if (!allPass) {
    console.error('Validation failed!');
    process.exit(1);
} else {
    console.log('All checks passed successfully!');
}
