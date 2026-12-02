const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const lines = fullHtml.split('\n');
console.log(lines.slice(13260, 13460).join('\n'));
