const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- renderTablaMovimientos ---');
console.log(lines.slice(11530, 11590).join('\n'));
console.log('--- filtrarMovimientos ---');
console.log(lines.slice(11590, 11645).join('\n'));
