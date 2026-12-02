const fs = require('fs');
const content = fs.readFileSync('templates/index.html', 'utf8');
const marker = 'id="modal-nuevo-movimiento"';
const startIdx = content.indexOf(marker);
if (startIdx === -1) {
  console.log("Not found");
  process.exit(1);
}
const openDiv = content.lastIndexOf('<div', startIdx);
let depth = 0;
let pos = openDiv;
let endDiv = -1;
while (pos < content.length) {
  if (content.startsWith('<div', pos) && (content[pos + 4] === ' ' || content[pos + 4] === '>')) {
    depth++;
    pos += 4;
  } else if (content.startsWith('</div>', pos)) {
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
const startLine = content.slice(0, openDiv).split('\n').length;
const endLine = content.slice(0, endDiv).split('\n').length;
console.log("Modal starts at char:", openDiv, "ends at char:", endDiv);
console.log("Starts at line:", startLine, "ends at line:", endLine);
console.log("First 100 chars:", JSON.stringify(content.slice(openDiv, openDiv + 100)));
console.log("Last 100 chars:", JSON.stringify(content.slice(endDiv - 100, endDiv)));
