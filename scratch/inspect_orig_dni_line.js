const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8').replace(/\r\n/g, '\n');
const lines = html.split('\n');

console.log(lines.slice(5225, 5255).join('\n'));
