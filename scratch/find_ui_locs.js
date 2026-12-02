const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
const keys = [
    'id="modal-', 'function irAFechaDiario', 'function cargarDiario',
    'function cargarCalendarizacionDiario', 'function setConceptoRapidoModal',
    'function abrirModalNuevoMovimiento', 'function actualizarBoletaModalEnVivo',
    'function filtrarEstudiantesFrontend', 'function renderizarEstudiantes',
    'function actualizarResumenAnioSeleccionado'
];
lines.forEach((l, i) => {
    for (const k of keys) {
        if (l.includes(k)) {
            console.log((i+1) + ': ' + l.trim().slice(0, 140));
            break;
        }
    }
});
