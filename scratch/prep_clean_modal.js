const fs = require('fs');

let exactOld = fs.readFileSync('scratch/exact_old_modal.html', 'utf8');

// 1. Remove Modulo III and Modulo IV buttons from exactOld
const mod3Regex = /<button type="button" onclick="setConceptoRapidoModal\('Módulo III'\)"[\s\S]*?<\/button>\s*/;
const mod4Regex = /<button type="button" onclick="setConceptoRapidoModal\('Módulo IV'\)"[\s\S]*?<\/button>\s*/;

exactOld = exactOld.replace(mod3Regex, '');
exactOld = exactOld.replace(mod4Regex, '');

console.log('Removed Modulo III and IV buttons.');
console.log('Contains Modulo III:', exactOld.includes('Módulo III'));
console.log('Contains Modulo IV:', exactOld.includes('Módulo IV'));
console.log('Contains Modulo 1 y Módulo 2:', exactOld.includes('Módulo 1 y Módulo 2'));

fs.writeFileSync('scratch/exact_old_modal_clean.html', exactOld, 'utf8');
