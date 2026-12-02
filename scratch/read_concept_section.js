const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');
const lines = content.split('\n');
console.log(lines.slice(250, 315).join('\n'));
