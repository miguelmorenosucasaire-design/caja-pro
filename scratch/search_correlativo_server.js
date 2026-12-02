const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');
const lines = code.split('\n');
lines.forEach((l, i) => {
  if (/max_nro|correlativo/i.test(l)) {
    console.log((i+1) + ': ' + l.trim());
  }
});
