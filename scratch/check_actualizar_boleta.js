const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const marker = 'function actualizarBoletaModalEnVivo()';
const idx = fullHtml.indexOf(marker);
console.log(fullHtml.slice(idx, idx + 2500));
