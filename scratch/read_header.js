const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');
const lines = content.split('\n');
console.log('First 60 lines:');
console.log(lines.slice(0, 60).join('\n'));
