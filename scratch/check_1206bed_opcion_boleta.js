const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const marker = 'function seleccionarOpcionEmisionBoleta';
const idx = fullHtml.indexOf(marker);
if (idx !== -1) {
  console.log(fullHtml.slice(idx, idx + 1200));
} else {
  console.log('Not found');
}
