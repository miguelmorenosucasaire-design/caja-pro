const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const start = content.indexOf('id="section-dashboard"');
const end = content.indexOf('id="section-resultados"');
console.log('Dashboard length:', end - start);
const dash = content.slice(start, end);
const lines = dash.split('\n');
lines.forEach((l, i) => {
  if (l.includes('filter') || l.includes('filtr') || l.includes('busc') || l.includes('input') || l.includes('select')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
