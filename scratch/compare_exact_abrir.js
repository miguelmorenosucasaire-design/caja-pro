const cp = require('child_process');
const fs = require('fs');
const oldHtml = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();
const curHtml = fs.readFileSync('templates/index.html', 'utf8');

function findExactFn(html, pattern) {
  const idx = html.indexOf(pattern);
  if (idx === -1) return 'NOT FOUND';
  return html.slice(idx, idx + 2500);
}

console.log('--- OLD FUNCTION ---');
console.log(findExactFn(oldHtml, 'function abrirModalNuevoMovimiento('));

console.log('\n--- CUR FUNCTION ---');
console.log(findExactFn(curHtml, 'function abrirModalNuevoMovimiento('));
