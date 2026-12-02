const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');

const matches = [...oldM.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
console.log('Total IDs in old modal:', matches.length);
console.log('Sample IDs:', matches.filter(id => id.includes('factura') || id.includes('voucher') || id.includes('boleta') || id.includes('form-')).slice(0, 40));
