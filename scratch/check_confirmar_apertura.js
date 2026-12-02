const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('confirmarAperturaAnio')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
const idx = content.indexOf('async function confirmarAperturaAnio');
console.log(content.slice(idx, idx + 1500));
