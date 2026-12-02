const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
html.split('\n').forEach((l, i) => {
  if (l.includes('function renderTablaEstudiantes') || l.includes('function cargarEstudiantes')) {
    console.log(`${i+1}: ${l.trim()}`);
  }
});
