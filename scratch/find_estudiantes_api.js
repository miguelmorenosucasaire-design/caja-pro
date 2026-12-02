const fs = require('fs');
const s = fs.readFileSync('server.js', 'utf8');
s.split('\n').forEach((l, i) => {
  if (l.includes("pathname === '/api/estudiantes'") || l.includes('function obtenerEstudiantes') || l.includes('SELECT') && l.includes('FROM estudiantes')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
