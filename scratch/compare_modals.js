const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');
const curM = fs.readFileSync('scratch/cur_modal.html', 'utf8');

console.log('--- OLD MODAL HEADER ---');
console.log(oldM.slice(0, 1200));

console.log('\n--- CUR MODAL HEADER ---');
console.log(curM.slice(0, 1200));
