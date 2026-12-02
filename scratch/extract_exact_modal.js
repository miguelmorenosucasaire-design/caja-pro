const { execSync } = require('child_process');
const fs = require('fs');

const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const marker = 'id="modal-nuevo-movimiento"';
const startIdx = fullHtml.indexOf(marker);
if (startIdx === -1) {
  console.log('Marker not found');
  process.exit(1);
}

const openDiv = fullHtml.lastIndexOf('<div', startIdx);
let depth = 0;
let pos = openDiv;
let endDiv = -1;

while (pos < fullHtml.length) {
  if (fullHtml.startsWith('<div', pos) && (fullHtml[pos + 4] === ' ' || fullHtml[pos + 4] === '>')) {
    depth++;
    pos += 4;
  } else if (fullHtml.startsWith('</div>', pos)) {
    depth--;
    pos += 6;
    if (depth === 0) {
      endDiv = pos;
      break;
    }
  } else {
    pos++;
  }
}

const exactModal = fullHtml.slice(openDiv, endDiv);
console.log('Exact modal length:', exactModal.length);
console.log('First 100 chars:', JSON.stringify(exactModal.slice(0, 100)));
console.log('Last 100 chars:', JSON.stringify(exactModal.slice(-100)));

fs.writeFileSync('scratch/exact_old_modal.html', exactModal, 'utf8');
console.log('Saved to scratch/exact_old_modal.html');
