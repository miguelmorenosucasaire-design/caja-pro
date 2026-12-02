const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
    if (l.includes('Saldo en Caja') || l.includes('total-ingresos') || l.includes('saldo-actual') || l.includes('stat-saldo')) {
        if (l.includes('<') || l.includes('id=')) {
            console.log((i+1) + ': ' + l.trim());
        }
    }
});
