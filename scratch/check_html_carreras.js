const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
    if (l.includes('carrera') || l.includes('Carrera')) {
        if (l.includes('section') || l.includes('id=')) {
            console.log((i+1) + ': ' + l.trim());
        }
    }
});
