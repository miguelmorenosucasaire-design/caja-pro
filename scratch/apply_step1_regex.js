const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// Replace top bar PDF button
const beforeTopPdfLen = html.length;
html = html.replace(/<!-- Exportar Hoja a PDF -->\s*<button onclick="exportarHojaPDF\(\)"[\s\S]*?<\/button>/, '');
console.log('topBarPdf removed:', html.length !== beforeTopPdfLen);

// Replace cajaPdf
const beforeCajaPdf = html.length;
html = html.replace(/<button onclick="exportarHojaPDF\(\)" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700[\s\S]*?<\/button>/, '');
console.log('cajaPdf removed:', html.length !== beforeCajaPdf);

// Replace gruposPdf
const beforeGruposPdf = html.length;
html = html.replace(/<button onclick="exportarHojaPDF\(\)" class="bg-rose-50 hover:bg-rose-100[\s\S]*?<\/button>/, '');
console.log('gruposPdf removed:', html.length !== beforeGruposPdf);

// Replace waModalHeader
const beforeWaHeader = html.length;
html = html.replace(/<button type="button" onclick="enviarBoletaModalPorWhatsApp\(\)" class="bg-green-600[\s\S]*?<\/button>/, '');
console.log('waModalHeader removed:', html.length !== beforeWaHeader);

// Replace waModalFooter
const beforeWaFooter = html.length;
html = html.replace(/<button type="button" onclick="enviarBoletaModalPorWhatsApp\(\)" class="flex-1 bg-green-600[\s\S]*?<\/button>/, '');
console.log('waModalFooter removed:', html.length !== beforeWaFooter);

// Replace fichaIrBoleta
const beforeFichaHeader = html.length;
html = html.replace(/<button type="button" onclick="irAFacturaDesdeFichaEstudiante\(\)"[\s\S]*?<\/button>/, '');
console.log('fichaIrBoleta removed:', html.length !== beforeFichaHeader);

// Replace fichaRowBoleta
const beforeFichaRow = html.length;
html = html.replace(/<button type="button" onclick="irAFacturaDesdeFichaEstudiante\(\$\{m\.id\}\)"[\s\S]*?<\/button>/, '');
console.log('fichaRowBoleta removed:', html.length !== beforeFichaRow);

// Replace fichaAbonoLink
const beforeFichaAbono = html.length;
html = html.replace(/<button type="button" onclick="irAFacturaDesdeFichaEstudiante\(\$\{a\.movimiento_id \|\| a\.id\}\)"[\s\S]*?<\/button>/, 
`<span class="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center space-x-1">
                                    <i class="fa-solid fa-receipt text-indigo-600 dark:text-indigo-400 text-xs mr-1"></i>
                                    <span>\${a.comprobante || 'N° ' + String(a.id).padStart(7, '0')}</span>
                                </span>`);
console.log('fichaAbonoLink changed:', html.length !== beforeFichaAbono);

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Done updating templates/index.html');
