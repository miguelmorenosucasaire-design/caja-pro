const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const lines = content.split('\n');

console.log('--- Search for abrirModalNuevoMovimiento ---');
lines.forEach((l, i) => {
  if (l.includes('abrirModalNuevoMovimiento') || l.includes('Registrar en Caja') || l.includes('Llenar Boleta')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
