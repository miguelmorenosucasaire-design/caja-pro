const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- SIDEBAR NAV ITEMS ---');
lines.forEach((l, i) => {
    if (l.includes('id="nav-') || l.includes('cambiarSeccion(')) {
        console.log((i+1) + ': ' + l.trim().slice(0, 140));
    }
});
console.log('--- SECTIONS ---');
lines.forEach((l, i) => {
    if (l.includes('id="section-')) {
        console.log((i+1) + ': ' + l.trim().slice(0, 140));
    }
});
