const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log(lines.slice(1985, 2035).join('\n'));
