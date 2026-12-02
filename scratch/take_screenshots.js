const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const assetsDir = path.resolve('public/img/screenshots');
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

const out = path.join(assetsDir, 'dashboard_hero.png');

console.log('Capturing dashboard screenshot to:', out);

const res = spawnSync(edge, [
  '--headless',
  '--disable-gpu',
  '--window-size=1440,900',
  '--screenshot=' + out,
  'http://127.0.0.1:5000/'
]);

console.log('Out exists?', fs.existsSync(out));
if (fs.existsSync(out)) {
  console.log('File size:', fs.statSync(out).size, 'bytes');
} else {
  console.log('Error:', res.stderr ? res.stderr.toString() : '');
}
