const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');

const funcs = [
  'seleccionarTipoMovimiento',
  'seleccionarRolPersonaModal',
  'setModoEmisionBoletaModal',
  'actualizarBoletaModalEnVivo',
  'guardarMovimiento',
  'imprimirBoletaModal',
  'descargarBoletaModalPDF',
  'cerrarModalNuevoMovimiento',
  'setConceptoRapidoModal',
  'limpiarConceptoModal',
  'setMontoModal'
];

funcs.forEach(f => {
  const idx = content.indexOf('function ' + f);
  console.log('function ' + f + ' exists in index.html:', idx !== -1);
});
