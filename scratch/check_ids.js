const fs = require('fs');
const content = fs.readFileSync('scratch/old_modal.html', 'utf8');

const idMatches = content.match(/id="([^"]+)"/g) || [];
const ids = idMatches.map(m => m.replace(/id="|"/g, ''));
console.log('Total IDs in old_modal:', ids.length);
console.log('First 35 IDs:', ids.slice(0, 35));
