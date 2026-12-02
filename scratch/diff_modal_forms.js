const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');
const curM = fs.readFileSync('scratch/cur_modal.html', 'utf8');

const oldLines = oldM.split('\n');
const curLines = curM.split('\n');

console.log('Old modal lines:', oldLines.length);
console.log('Cur modal lines:', curLines.length);

// Compare left column in both
console.log('--- OLD MODAL FORM (lines 0-150) ---');
console.log(oldLines.slice(0, 150).join('\n'));

console.log('--- CUR MODAL FORM (lines 0-150) ---');
console.log(curLines.slice(0, 150).join('\n'));
