const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');

const startIdx = html.indexOf('id="grid-grupos"');
const endIdx = html.indexOf('id="vista-secciones-vacia"');
console.log('Snippet:');
console.log(html.substring(startIdx, endIdx));
