const { execSync } = require('child_process');
const html = execSync('git show 0e213a0:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const marker = 'id="page-active-sheet-name"';
const idx = html.indexOf(marker);
console.log(html.slice(idx - 200, idx + 800));
