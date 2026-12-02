const fs = require('fs');

// Simple DOM Mock
const dom = {
  elements: {
    'form-concepto': { value: '' },
    'form-notas': { value: '' },
    'chk-modal-otros': { checked: false },
    'form-carrera': { value: 'Computación e Informática' },
    'form-nombre': { value: 'Juan Perez' },
    'form-dni': { value: '12345678' },
    'form-telefono': { value: '987654321' },
    'form-turno': { value: 'Tarde' },
    'form-comprobante': { value: '0000853' },
    'form-monto': { value: '50' },
    'form-fecha': { value: '2026-11-26' },
    'modal-boleta-nota-otros': { innerText: '' },
    'copia-modal-boleta-nota-otros': { innerText: '' },
    'modal-boleta-total': { innerText: '' },
    'copia-modal-boleta-total': { innerText: '' },
    'modal-check-constancia': { innerText: '' },
    'copia-modal-check-constancia': { innerText: '' },
    'modal-check-fut': { innerText: '' },
    'copia-modal-check-fut': { innerText: '' }
  },
  getElementById(id) {
    if (!this.elements[id]) {
      this.elements[id] = { value: '', innerText: '', checked: false, classList: { add() {}, remove() {} } };
    }
    return this.elements[id];
  }
};

global.document = dom;
global.window = {};
global.actualizarEstilosBotonesConceptoRapido = () => {};
global.modalCuadrosEstado = {
  modulos: [false, false, false, false, false, false, false],
  constancia: false,
  fut: false,
  otros: false
};
global.actualizarBoletaModalEnVivo = function() {
  const notas = dom.elements['form-notas'].value;
  dom.elements['modal-boleta-nota-otros'].innerText = notas;
  dom.elements['copia-modal-boleta-nota-otros'].innerText = notas;
};

// Read function code from templates/index.html
const html = fs.readFileSync('templates/index.html', 'utf8');
const fnStart = html.indexOf('function setConceptoRapidoModal(concepto)');
const fnEnd = html.indexOf('function actualizarEstilosBotonesConceptoRapido', fnStart);
const fnCode = html.slice(fnStart, fnEnd);
eval(fnCode);

console.log('--- Step 1: Click Módulo 1 y Módulo 2 ---');
setConceptoRapidoModal('Módulo 1 y Módulo 2');
console.log('form-notas:', dom.elements['form-notas'].value);
console.log('modalCuadrosEstado.modulos:', global.modalCuadrosEstado.modulos.slice(0, 2));
console.log('Voucher Línea 4:', dom.elements['modal-boleta-nota-otros'].innerText);
if (dom.elements['form-notas'].value.includes('Computación')) throw new Error('Career leaked into notas!');

console.log('--- Step 2: Click + Certificado de Estudios ---');
setConceptoRapidoModal('Certificado de Estudios');
console.log('form-notas:', dom.elements['form-notas'].value);
console.log('modalCuadrosEstado.modulos:', global.modalCuadrosEstado.modulos.slice(0, 2));
console.log('Voucher Línea 4:', dom.elements['modal-boleta-nota-otros'].innerText);
if (dom.elements['form-notas'].value !== 'Módulo 1 y Módulo 2, Certificado de Estudios') throw new Error('Multi-select failed!');
if (dom.elements['form-notas'].value.includes('Computación')) throw new Error('Career leaked into notas!');

console.log('--- Step 3: Click + FUT ---');
setConceptoRapidoModal('FUT (Formulario Único de Trámite)');
console.log('form-notas:', dom.elements['form-notas'].value);
console.log('modalCuadrosEstado.fut:', global.modalCuadrosEstado.fut);
console.log('Voucher Línea 4:', dom.elements['modal-boleta-nota-otros'].innerText);
if (!global.modalCuadrosEstado.fut) throw new Error('FUT box not checked!');

console.log('--- Step 4: Toggle off FUT ---');
setConceptoRapidoModal('FUT (Formulario Único de Trámite)');
console.log('form-notas:', dom.elements['form-notas'].value);
console.log('modalCuadrosEstado.fut:', global.modalCuadrosEstado.fut);
if (global.modalCuadrosEstado.fut) throw new Error('FUT box should be unchecked after toggle off!');
if (dom.elements['form-notas'].value !== 'Módulo 1 y Módulo 2, Certificado de Estudios') throw new Error('Toggle off failed!');

console.log('ALL SIMULATION CHECKS PASSED 100%!');
