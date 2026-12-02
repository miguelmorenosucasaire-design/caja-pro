const fs = require('fs');
const oldM = fs.readFileSync('scratch/old_modal.html', 'utf8');
const curM = fs.readFileSync('scratch/cur_modal.html', 'utf8');

function getFormInputs(html) {
  const lines = html.split('\n');
  const labels = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.includes('<label') || l.includes('id="form-') || l.includes('id="ajustes-') || l.includes('llenar-boleta') || l.includes('Monto')) {
      labels.push(l.trim());
    }
    if (l.includes('COLUMNA DERECHA') || l.includes('lg:col-span-6') && i > 300) {
      if (i > 100) break;
    }
  }
  return labels;
}

console.log('--- OLD FORM LABELS/IDS ---');
console.log(getFormInputs(oldM).slice(0, 35).join('\n'));

console.log('\n--- CUR FORM LABELS/IDS ---');
console.log(getFormInputs(curM).slice(0, 35).join('\n'));
