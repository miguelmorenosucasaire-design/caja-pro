const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const lines = fullHtml.split('\n');
lines.forEach((l, i) => {
  if (l.includes('abrirModalNuevoMovimiento')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
