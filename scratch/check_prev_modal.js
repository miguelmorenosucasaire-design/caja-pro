const cp = require('child_process');
const html = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();
const start = html.indexOf('id="modal-nuevo-movimiento"');
if (start !== -1) {
  const block = html.slice(start - 100, start + 4000);
  console.log(block);
} else {
  console.log('Not found');
}
