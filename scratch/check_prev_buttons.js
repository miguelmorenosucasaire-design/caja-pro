const cp = require('child_process');
const fs = require('fs');

const oldHtml = cp.execSync('git show 1206bed:templates/index.html', { maxBuffer: 15 * 1024 * 1024 }).toString();

// Check opening functions
const matches = oldHtml.match(/function abrirModalNuevoMovimiento[\s\S]*?(?=function [a-zA-Z0-9_$]+\()/);
if (matches) {
  console.log('--- OLD abrirModalNuevoMovimiento ---');
  console.log(matches[0].slice(0, 2000));
}

// Check buttons in header
const lines = oldHtml.split('\n');
console.log('--- OLD HEADER / ACTION BUTTONS ---');
lines.forEach((l, idx) => {
  if (l.includes('abrirModalNuevoMovimiento') || l.includes('Emitir Boleta') || l.includes('Nuevo Movimiento')) {
    console.log(`L${idx+1}: ${l.trim()}`);
  }
});
