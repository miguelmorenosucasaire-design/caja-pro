const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8').replace(/\r\n/g, '\n');

// Find modal-recibo-original and modal-recibo-copia
const origIdx = html.indexOf('id="modal-recibo-original"');
const copiaIdx = html.indexOf('id="modal-recibo-copia"');

console.log('--- Original Voucher Header & Datos ---');
console.log(html.substring(origIdx, origIdx + 800));

console.log('--- Copia Voucher Header & Datos ---');
console.log(html.substring(copiaIdx, copiaIdx + 800));
