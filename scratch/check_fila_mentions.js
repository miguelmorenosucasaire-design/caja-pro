const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
  if (l.toLowerCase().includes('fila #') || l.toLowerCase().includes('fila#')) {
    console.log(`${i+1}: ${l.trim()}`);
  }
});
