const cp = require('child_process');
const oldHtml = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();

const lines = oldHtml.split('\n');
console.log(lines.slice(13455, 13550).join('\n'));
