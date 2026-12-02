const fs = require('fs');
const oldModal = fs.readFileSync('scratch/old_modal.html', 'utf8');
console.log("oldModal length:", oldModal.length);
console.log("First 150 chars:", JSON.stringify(oldModal.slice(0, 150)));
console.log("Last 150 chars:", JSON.stringify(oldModal.slice(-150)));

// Check some key IDs inside oldModal
const ids = [
  'modal-nuevo-movimiento',
  'mov-tipo-ingreso',
  'mov-tipo-egreso',
  'btn-toggle-emitir-boleta-si',
  'btn-toggle-emitir-boleta-no',
  'mov-grupo',
  'mov-encargado',
  'tab-persona-estudiante',
  'mov-alumno',
  'mov-carrera',
  'mov-comprobante',
  'mov-monto',
  'mov-concepto',
  'boleta-preview-serie',
  'boleta-preview-copia-serie',
  'btn-submit-solo-guardar',
  'btn-submit-guardar-imprimir'
];

ids.forEach(id => {
  console.log(`Contains id "${id}":`, oldModal.includes(id));
});
