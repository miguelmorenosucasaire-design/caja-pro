const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8').replace(/\r\n/g, '\n');
const lines = html.split('\n');

lines.forEach((l, i) => {
    if (l.includes('modal-boleta-dni') || l.includes('modal-boleta-telefono') || l.includes('modal-boleta-estudiante') || l.includes('copia-modal-boleta')) {
        console.log(`${i+1}: ${l.trim()}`);
    }
});
