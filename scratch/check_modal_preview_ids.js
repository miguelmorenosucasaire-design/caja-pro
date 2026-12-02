const fs = require('fs');
const content = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');

const idMatches = content.match(/id="([^"]+)"/g) || [];
const ids = idMatches.map(m => m.replace(/id="|"/g, ''));
console.log('All IDs with boleta/preview/recibo/talonario:');
ids.filter(id => id.includes('boleta') || id.includes('preview') || id.includes('recibo') || id.includes('talonario') || id.includes('voucher') || id.includes('col') || id.includes('derecha')).forEach(id => {
  console.log(' -', id);
});
