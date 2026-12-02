const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const funcs = [
  'setModoEmisionBoletaModal',
  'descargarBoletaModalPDF',
  'abrirModalNuevoMovimiento',
  'cerrarModalNuevoMovimiento'
];

funcs.forEach(f => {
  const marker = 'function ' + f;
  const idx = fullHtml.indexOf(marker);
  if (idx !== -1) {
    const lineNum = fullHtml.slice(0, idx).split('\n').length;
    console.log(marker, 'starts at line:', lineNum);
  } else {
    console.log(marker, 'NOT found in 1206bed');
  }
});
