const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');

const marker = 'async function seleccionarAnioOperativo';
const idx = content.indexOf(marker);
if (idx !== -1) {
  console.log(content.slice(idx, idx + 1500));
} else {
  console.log('Not found');
}
