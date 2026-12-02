const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');
const lines = code.split('\n');
console.log('--- 2390-2410 ---');
console.log(lines.slice(2390, 2410).join('\n'));
console.log('--- 2460-2480 ---');
console.log(lines.slice(2460, 2480).join('\n'));
