const fs = require('fs');
const content = fs.readFileSync('server.js', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.includes("pathname === '/api/estudiantes/nuevo-con-recibo'")) {
    console.log((idx+1) + ': ' + l);
    console.log(lines.slice(idx, idx + 60).join('\n'));
  }
});
