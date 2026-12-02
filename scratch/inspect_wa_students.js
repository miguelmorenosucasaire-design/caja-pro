const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
console.log('--- 11905-11925 ---');
console.log(lines.slice(11905, 11925).join('\n'));
console.log('--- 11985-12000 ---');
console.log(lines.slice(11985, 12000).join('\n'));
console.log('--- 15600-15615 ---');
console.log(lines.slice(15600, 15615).join('\n'));
