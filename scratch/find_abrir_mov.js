const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
    if (/function abrirModalNuevoMovimiento\(/i.test(l) || /select-estudiante-modal/i.test(l)) {
        console.log(`${i+1}: ${l.trim().substring(0, 100)}`);
    }
});
