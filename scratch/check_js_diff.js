const cp = require('child_process');
const diff = cp.execSync('git diff 1206bed -- templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();

const lines = diff.split('\n');
const jsChanges = [];
let inScript = false;
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  if (l.includes('<script>')) inScript = true;
  if (l.includes('</script>')) inScript = false;
  if (inScript && (l.startsWith('+function ') || l.startsWith('-function ') || l.startsWith('+async function ') || l.startsWith('-async function '))) {
    jsChanges.push(l);
  }
}
console.log('JS Function changes in script:');
console.log(jsChanges.join('\n'));
