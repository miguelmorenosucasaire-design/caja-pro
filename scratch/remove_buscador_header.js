const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Remove contenedor-buscador-global from the header
const markerBuscador = '<!-- Buscador Predictivo Global de Estudiantes (Omnibox en Cabecera) -->';
const startBuscador = html.indexOf(markerBuscador);
if (startBuscador !== -1) {
    const endDivMarker = '</div>\n            </div>';
    const endBuscador = html.indexOf(endDivMarker, startBuscador);
    if (endBuscador !== -1) {
        html = html.slice(0, startBuscador) + html.slice(endBuscador + endDivMarker.length);
        console.log('Removed contenedor-buscador-global from header successfully.');
    } else {
        console.warn('Could not find end of contenedor-buscador-global');
    }
} else {
    console.warn('Marker contenedor-buscador-global not found');
}

// 2. Change header button from Registrar en Caja to + Nuevo
html = html.replace(
    /<!-- Registrar en Caja Rápido -->\s*<button onclick="abrirModalNuevoMovimiento\(\)" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs">\s*<i class="fa-solid fa-cash-register"><\/i>\s*<span class="hidden sm:inline">Registrar en Caja<\/span>\s*<\/button>/,
    `<!-- Nuevo Movimiento Rápido -->
                <button onclick="abrirModalNuevoMovimiento()" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs">
                    <i class="fa-solid fa-plus-circle"></i>
                    <span class="hidden sm:inline">Nuevo</span>
                </button>`
);

// 3. Clean Dashboard Quick Access buttons
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\(\)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-\[1.02\] active:scale-\[0.98\]">\s*<i class="fa-solid fa-cash-register"><\/i>\s*<span>\+ Registrar en Caja<\/span>\s*<\/button>\s*<button onclick="abrirModalEmitirBoleta\(\)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-\[1.02\] active:scale-\[0.98\]">\s*<i class="fa-solid fa-receipt"><\/i>\s*<span>\+ Llenar Boleta \(F2\)<\/span>\s*<\/button>\s*<button onclick="abrirModalCajaChicaDirecto\(\)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-700 hover:bg-slate-600 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-\[1.02\] active:scale-\[0.98\]">\s*<i class="fa-solid fa-coins"><\/i>\s*<span>Caja Chica \(Ctrl\+M\)<\/span>\s*<\/button>/,
    `<button onclick="abrirModalNuevoMovimiento('Estudiante')" class="bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">
                            <i class="fa-solid fa-receipt"></i>
                            <span>+ Emitir Boleta (F2)</span>
                        </button>
                        <button onclick="abrirModalNuevoMovimiento()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">
                            <i class="fa-solid fa-plus-circle"></i>
                            <span>+ Nuevo Movimiento</span>
                        </button>`
);

// 4. Clean any remaining "Registrar en Caja" in Caja section
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\(\)" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\s*<i class="fa-solid fa-plus-circle"><\/i>\s*<span>Registrar en Caja<\/span>\s*<\/button>/g,
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">
                            <i class="fa-solid fa-circle-plus"></i>
                            <span>Nuevo Movimiento</span>
                        </button>`
);

html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\(\)" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">\s*<i class="fa-solid fa-plus"><\/i>\s*<span>Registrar en Caja<\/span>\s*<\/button>/g,
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">
                        <i class="fa-solid fa-circle-plus"></i>
                        <span>Nuevo Movimiento</span>
                    </button>`
);

// 5. Clean text in instructions
html = html.replace(
    /\+ Registrar en Caja \(Ctrl\+M\)/g,
    '+ Nuevo Movimiento (Ctrl+M)'
);
html = html.replace(
    /Registrar en Caja \/ Llenar Boleta al Estudiante/g,
    'Nuevo Movimiento / Boleta al Estudiante'
);

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('templates/index.html updated successfully.');
