const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const idx = content.indexOf('async function guardarMovimiento(e)');
console.log('Current guardarMovimiento in index.html:');
console.log(content.slice(idx, idx + 1800));
