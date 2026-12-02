const cp = require('child_process');
const fs = require('fs');
const oldHtml = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();
const curHtml = fs.readFileSync('templates/index.html', 'utf8');

const oldStart = oldHtml.indexOf('id="modal-nuevo-movimiento"');
const oldEnd = oldHtml.indexOf('<!-- =================================================================== -->\n    <!-- MODAL INSTITUCIONAL: ATAJOS DE TECLADO', oldStart);
const oldModal = oldHtml.slice(oldStart, oldEnd !== -1 ? oldEnd : oldStart + 15000);

const curStart = curHtml.indexOf('id="modal-nuevo-movimiento"');
const curEnd = curHtml.indexOf('<!-- =================================================================== -->\n    <!-- MODAL INSTITUCIONAL: ATAJOS DE TECLADO', curStart);
const curModal = curHtml.slice(curStart, curEnd !== -1 ? curEnd : curStart + 15000);

fs.writeFileSync('scratch/old_modal.html', oldModal);
fs.writeFileSync('scratch/cur_modal.html', curModal);

console.log('Old modal length:', oldModal.length);
console.log('Cur modal length:', curModal.length);
