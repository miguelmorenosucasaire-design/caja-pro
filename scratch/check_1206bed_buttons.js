const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const lines = fullHtml.split('\n');
console.log('--- Lines 1320-1350 in 1206bed ---');
console.log(lines.slice(1320, 1350).join('\n'));

console.log('--- Lines 1530-1560 in 1206bed ---');
console.log(lines.slice(1530, 1560).join('\n'));

console.log('--- Lines 1660-1695 in 1206bed ---');
console.log(lines.slice(1660, 1695).join('\n'));
