const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log(lines.slice(2430, 2480).join('\n'));
