const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');

const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.toLowerCase().includes('módulo') || l.toLowerCase().includes('modulo')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
