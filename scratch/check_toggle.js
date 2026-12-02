const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');

const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('btn-toggle-emitir-boleta') || l.includes('toggleEmitirBoleta') || l.includes('setModoEmision')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
