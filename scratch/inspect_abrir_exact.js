const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- 13345-13365 ---');
console.log(lines.slice(13345, 13365).join('\n'));
console.log('--- 13485-13530 ---');
console.log(lines.slice(13485, 13530).join('\n'));
