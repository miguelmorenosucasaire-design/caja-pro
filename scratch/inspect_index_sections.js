const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const lines = content.split('\n');

console.log('Searching header, modal-nuevo-movimiento, and section-respaldos...');
lines.forEach((line, idx) => {
  if (line.includes('<header') || line.includes('id="main-header"')) {
    console.log('Header line:', idx + 1, line.slice(0, 80));
  }
  if (line.includes('id="modal-nuevo-movimiento"')) {
    console.log('Modal nuevo movimiento line:', idx + 1);
  }
  if (line.includes('id="section-respaldos"')) {
    console.log('Section respaldos line:', idx + 1);
  }
});
