const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Toggle in filter bar
const filterBarRegex = /(<select id="filtro-grupos-turno"[\s\S]*?<\/select>\s*<\/div>)(\s*<\/div>)/;
if (filterBarRegex.test(html)) {
    const toggleHtml = `
                        <!-- Selector de Vista: Tarjetas vs Tabla -->
                        <div class="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            <button type="button" id="btn-vista-grupos-tarjetas" onclick="cambiarVistaGrupos('tarjetas')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs cursor-pointer">
                                <i class="fa-solid fa-table-cells-large"></i>
                                <span>Tarjetas</span>
                            </button>
                            <button type="button" id="btn-vista-grupos-tabla" onclick="cambiarVistaGrupos('tabla')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer">
                                <i class="fa-solid fa-list-ul"></i>
                                <span>Tabla</span>
                            </button>
                        </div>$2`;
    html = html.replace(filterBarRegex, `$1${toggleHtml}`);
    console.log('✔ Filter bar toggle added');
} else {
    console.log('⚠ filterBarRegex failed');
}

// 2. Un-nest #contenedor-grupos-tabla
const gridAndTableRegex = /(<div id="grid-grupos"[^>]*>[\s\S]*?<div class="col-span-3 text-center py-12 text-slate-400">[^<]*<\/div>)\s*(<div id="contenedor-grupos-tabla"[\s\S]*?<\/table>\s*<\/div>\s*<\/div>)\s*(<\/div>)/;
if (gridAndTableRegex.test(html)) {
    html = html.replace(gridAndTableRegex, `$1</div>\n\n$2`);
    console.log('✔ un-nested table and grid successfully');
} else {
    console.log('⚠ gridAndTableRegex failed');
}

// 3. Update badge-grupos-count in cargarGrupos
const cargarGruposRegex = /(renderGrupos\(gruposGlobales\);[\s\r\n]*renderDashboardGrupos\(gruposGlobales\);)/;
if (cargarGruposRegex.test(html)) {
    html = html.replace(cargarGruposRegex, `$1\n                const bCount = document.getElementById('badge-grupos-count');\n                if (bCount) bCount.textContent = gruposGlobales.length;`);
    console.log('✔ badge-grupos-count in cargarGrupos added');
} else {
    console.log('⚠ cargarGruposRegex failed');
}

// 4. In renderGrupos, also ensure badge-grupos-count is updated
const renderGruposCountRegex = /(const countEl = document\.getElementById\('grupos-total-count'\);[\s\S]*?if \(countEl\) countEl\.innerText = \(lista \|\| \[\]\)\.length \+ ' Activos';)/;
if (renderGruposCountRegex.test(html)) {
    html = html.replace(renderGruposCountRegex, `$1\n            const bCountSide = document.getElementById('badge-grupos-count');\n            if (bCountSide) bCountSide.textContent = (lista || []).length;`);
    console.log('✔ badge-grupos-count in renderGrupos added');
} else {
    console.log('⚠ renderGruposCountRegex failed');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Templates updated with regex');
