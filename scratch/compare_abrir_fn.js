const cp = require('child_process');
const fs = require('fs');
const oldHtml = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();
const curHtml = fs.readFileSync('templates/index.html', 'utf8');

function extractFn(html, name) {
  const idx = html.indexOf('function ' + name);
  if (idx === -1) return 'NOT FOUND';
  return html.slice(idx, idx + 1800);
}

console.log('--- OLD abrirModalNuevoMovimiento ---');
console.log(extractFn(oldHtml, 'abrirModalNuevoMovimiento'));

console.log('\n--- CUR abrirModalNuevoMovimiento ---');
console.log(extractFn(curHtml, 'abrirModalNuevoMovimiento'));
