const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');

function findSnippet(keyword) {
    const idx = html.indexOf(keyword);
    if (idx !== -1) {
        console.log(`Found "${keyword}" at ${idx}:`);
        console.log(html.substring(idx - 20, idx + 180));
        console.log('---');
    } else {
        console.log(`Keyword "${keyword}" NOT found.`);
    }
}

findSnippet('function abrirModalNuevoMovimiento');
findSnippet('function cerrarModalNuevoMovimiento');
findSnippet('poblarSelectorEstudiantesModal');
