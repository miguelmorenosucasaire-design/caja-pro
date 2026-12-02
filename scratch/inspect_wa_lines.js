const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- 5225-5235 ---');
console.log(lines.slice(5223, 5235).join('\n'));
console.log('--- 5495-5510 ---');
console.log(lines.slice(5495, 5510).join('\n'));
