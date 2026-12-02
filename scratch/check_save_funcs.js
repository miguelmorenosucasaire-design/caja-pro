const { execSync } = require('child_process');
const fullHtml = execSync('git show 1206bed:templates/index.html', { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');

const funcs = ['guardarSoloBaseDatosModal', 'guardarEImprimirBoletaModal', 'actualizarBoletaModalEnVivo'];
funcs.forEach(f => {
  const marker = 'async function ' + f;
  const marker2 = 'function ' + f;
  let idx = fullHtml.indexOf(marker);
  if (idx === -1) idx = fullHtml.indexOf(marker2);
  if (idx !== -1) {
    console.log('===', f, '===');
    console.log(fullHtml.slice(idx, idx + 1000));
  } else {
    console.log(f, 'NOT found in 1206bed');
  }
});
