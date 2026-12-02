const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const assetsDir = path.resolve('public/img/screenshots');
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

const shots = [
  { name: 'dashboard_hero.png', url: 'http://127.0.0.1:5000/', w: 1440, h: 900 },
  { name: 'boleta_modal.png', url: 'http://127.0.0.1:5000/?modal=nuevo', w: 1440, h: 900 },
  { name: 'estudiantes_padron.png', url: 'http://127.0.0.1:5000/?sec=estudiantes', w: 1440, h: 900 },
  { name: 'deudores_control.png', url: 'http://127.0.0.1:5000/?sec=deudores', w: 1440, h: 900 }
];

for (const s of shots) {
  const out = path.join(assetsDir, s.name);
  console.log(`Capturing ${s.name}...`);
  spawnSync(edge, [
    '--headless',
    '--disable-gpu',
    `--window-size=${s.w},${s.h}`,
    '--screenshot=' + out,
    s.url
  ]);
  if (fs.existsSync(out)) {
    console.log(`  ✔ Saved ${s.name} (${fs.statSync(out).size} bytes)`);
  } else {
    console.log(`  ❌ Failed to save ${s.name}`);
  }
}
