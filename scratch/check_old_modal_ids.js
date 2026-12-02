const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');

console.log('Old modal start:', oldM.indexOf('id="modal-nuevo-movimiento"'));
console.log('Old modal total length:', oldM.length);

// Check if old modal has all essential IDs
const ids = [
  'form-nuevo-movimiento', 'form-tipo', 'form-grupo', 'form-encargado',
  'form-nombre', 'form-carrera', 'form-comprobante', 'form-dni',
  'form-telefono', 'form-turno', 'form-monto', 'form-concepto',
  'factura-nro-comprobante', 'copia-factura-nro-comprobante',
  'factura-estudiante', 'copia-factura-estudiante',
  'factura-carrera', 'copia-factura-carrera',
  'box-mod-1', 'copia-box-mod-1',
  'box-mod-7', 'copia-box-mod-7',
  'check-constancia', 'copia-check-constancia',
  'check-fut', 'copia-check-fut',
  'factura-monto-total', 'copia-factura-monto-total',
  'factura-dia', 'copia-factura-dia',
  'factura-mes', 'copia-factura-mes',
  'factura-ano', 'copia-factura-ano'
];

const missing = ids.filter(id => !oldM.includes(`id="${id}"`));
console.log('Missing IDs in old modal:', missing);
