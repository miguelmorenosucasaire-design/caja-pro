const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');

const marker = 'async function cargarGestionAnios()';
const idx = content.indexOf(marker);
if (idx !== -1) {
  console.log(content.slice(idx, idx + 2500));
} else {
  console.log('Not found');
}
