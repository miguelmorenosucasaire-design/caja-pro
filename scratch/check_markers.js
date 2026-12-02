const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');

console.log('modal-nuevo-movimiento exists:', html.includes('id="modal-nuevo-movimiento"'));
console.log('modal-boleta-dni exists:', html.includes('id="modal-boleta-dni"'));
console.log('copia-modal-boleta-dni exists:', html.includes('id="copia-modal-boleta-dni"'));
console.log('enviarBoletaModalPorWhatsApp exists:', html.includes('enviarBoletaModalPorWhatsApp'));
console.log('modal-nuevo-estudiante-factura exists:', html.includes('id="modal-nuevo-estudiante-factura"'));
