const fs = require('fs');

const origPath = 'templates/index.html';
const backupPath = 'scratch/index_backup_before_modal_replace.html';
const cleanModalPath = 'scratch/exact_old_modal_clean.html';

let html = fs.readFileSync(origPath, 'utf8');
fs.writeFileSync(backupPath, html, 'utf8');
console.log('Saved backup to', backupPath);

const cleanModal = fs.readFileSync(cleanModalPath, 'utf8');

// 1. Locate #modal-nuevo-movimiento
const marker = 'id="modal-nuevo-movimiento"';
const markerIdx = html.indexOf(marker);
if (markerIdx === -1) {
    console.error('Marker #modal-nuevo-movimiento not found!');
    process.exit(1);
}
const openDiv = html.lastIndexOf('<div', markerIdx);
let depth = 0;
let pos = openDiv;
let endDiv = -1;
while (pos < html.length) {
    if (html.startsWith('<div', pos) && (html[pos + 4] === ' ' || html[pos + 4] === '>')) {
        depth++;
        pos += 4;
    } else if (html.startsWith('</div>', pos)) {
        depth--;
        pos += 6;
        if (depth === 0) {
            endDiv = pos;
            break;
        }
    } else {
        pos++;
    }
}
console.log('Replacing modal from char', openDiv, 'to', endDiv, '(length:', endDiv - openDiv, ')');
html = html.slice(0, openDiv) + cleanModal + html.slice(endDiv);

// 2. Restore Sidebar button
// Match any button with onclick="abrirModalNuevoMovimiento('', 'caja')" in sidebar
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\([^)]*\)" class="w-full bg-indigo-600[\s\S]*?<span>Registrar en Caja<\/span>\s*<\/button>/,
    `<button onclick="abrirModalNuevoMovimiento()" class="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-sm flex items-center justify-center space-x-2 transition-all active:scale-[0.98] text-xs tracking-wider uppercase">
            <i class="fa-solid fa-circle-plus text-sm"></i>
            <span>Nuevo Movimiento</span>
        </button>`
);

// 3. Restore Top Header button
html = html.replace(
    /<!-- Registrar en Caja Rápido -->\s*<button onclick="abrirModalNuevoMovimiento\([^)]*\)" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs">\s*<i class="fa-solid fa-plus-circle"><\/i>\s*<span class="hidden sm:inline">Registrar en Caja<\/span>\s*<\/button>/,
    `<!-- Nuevo Movimiento Rápido -->
                <button onclick="abrirModalNuevoMovimiento()" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs">
                    <i class="fa-solid fa-plus-circle"></i>
                    <span class="hidden sm:inline">Nuevo</span>
                </button>`
);

// 4. Restore Dashboard buttons
// Search for dashboard buttons around line 1675
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\('', 'caja'\)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-\[1.02\] active:scale-\[0.98\]">\s*<i class="fa-solid fa-cash-register"><\/i>\s*<span>\+ Registrar en Caja<\/span>\s*<\/button>\s*<button onclick="abrirModalNuevoMovimiento\('Estudiante', 'boleta'\)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-\[1.02\] active:scale-\[0.98\]">\s*<i class="fa-solid fa-receipt"><\/i>\s*<span>\+ Llenar Boleta \(F2\)<\/span>\s*<\/button>/,
    `<button onclick="abrirModalNuevoMovimiento('Estudiante')" class="bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">
                    <i class="fa-solid fa-receipt"></i>
                    <span>+ Emitir Boleta (F2)</span>
                </button>
                <button onclick="abrirModalNuevoMovimiento()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">
                    <i class="fa-solid fa-plus-circle"></i>
                    <span>+ Nuevo Movimiento</span>
                </button>`
);

// 5. Section Caja Chica buttons: replace any "Registrar en Caja" with "Nuevo Movimiento"
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\(\)" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\s*<i class="fa-solid fa-circle-plus"><\/i>\s*<span>Registrar en Caja<\/span>\s*<\/button>/g,
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">
                    <i class="fa-solid fa-circle-plus"></i>
                    <span>Nuevo Movimiento</span>
                </button>`
);
html = html.replace(
    /<button onclick="abrirModalNuevoMovimiento\(\)" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">\s*<i class="fa-solid fa-circle-plus"><\/i>\s*<span>Registrar en Caja<\/span>\s*<\/button>/g,
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">
                    <i class="fa-solid fa-circle-plus"></i>
                    <span>Nuevo Movimiento</span>
                </button>`
);

// 6. Restore abrirModalNuevoMovimiento function
const funcAbrirOriginal = `        // MODAL NUEVO MOVIMIENTO
        function abrirModalNuevoMovimiento(rolPreseleccionado = '') {
            if (typeof cargarConceptosPersonalizadosEnSelector === 'function') cargarConceptosPersonalizadosEnSelector();
            if (rolPreseleccionado) {
                seleccionarRolPersonaModal(rolPreseleccionado);
            } else {
                seleccionarRolPersonaModal('Estudiante');
            }
            seleccionarTipoMovimiento('Ingreso');

            // Resetear banners de boleta en vivo
            const bEdicion = document.getElementById('modal-boleta-banner-edicion');
            const bEmitido = document.getElementById('modal-boleta-banner-emitido');
            if (bEdicion) bEdicion.classList.remove('hidden');
            if (bEmitido) bEmitido.classList.add('hidden');

            const fFecha = document.getElementById('form-fecha');
            if (fFecha && !fFecha.value) {
                fFecha.value = new Date().toISOString().split('T')[0];
            }

            // Consultar el próximo correlativo oficial exacto del backend
            fetch('/api/movimientos/proximo-comprobante')
                .then(r => r.json())
                .then(d => {
                    const inpComp = document.getElementById('form-comprobante');
                    if (inpComp && d.proximo_comprobante) {
                        inpComp.value = d.proximo_comprobante;
                    }
                    actualizarBoletaModalEnVivo();
                })
                .catch(() => {
                    actualizarBoletaModalEnVivo();
                });

            // Poblar datalist de sugerencias con estudiantes globales
            const dl = document.getElementById('lista-estudiantes-sugerencias');
            if (dl && estudiantesGlobales && estudiantesGlobales.length > 0) {
                dl.innerHTML = estudiantesGlobales.map(e => \`<option value="\${e.nombre}">\${e.dni ? 'DNI: ' + e.dni + ' - ' : ''}\${e.carrera || ''}</option>\`).join('');
            }

            // Sugerir el siguiente número correlativo oficial de comprobante
            const inpComp = document.getElementById('form-comprobante');
            if (inpComp) {
                let maxNro = 807;
                if (movimientosGlobales && movimientosGlobales.length > 0) {
                    movimientosGlobales.forEach(m => {
                        if (m.comprobante) {
                            const n = parseInt(String(m.comprobante).replace(/\\D/g, ''), 10);
                            if (!isNaN(n) && n > maxNro) maxNro = n;
                        }
                    });
                }
                inpComp.value = String(maxNro + 1).padStart(7, '0');
            }

            document.getElementById('modal-nuevo-movimiento').classList.remove('hidden');
        }`;

// Replace opening function in html
const abrirIdx = html.indexOf('function abrirModalNuevoMovimiento(');
if (abrirIdx !== -1) {
    // Find the end of this function
    const openBrace = html.indexOf('{', abrirIdx);
    let d = 0;
    let p = openBrace;
    let endBrace = -1;
    while (p < html.length) {
        if (html[p] === '{') d++;
        else if (html[p] === '}') {
            d--;
            if (d === 0) {
                endBrace = p + 1;
                break;
            }
        }
        p++;
    }
    html = html.slice(0, abrirIdx) + funcAbrirOriginal + html.slice(endBrace);
    console.log('Replaced function abrirModalNuevoMovimiento successfully.');
}

// 7. Ensure guardarSoloBaseDatosModal and guardarEImprimirDirectoModal are present
if (!html.includes('function guardarSoloBaseDatosModal')) {
    const helperCode = `
        async function guardarSoloBaseDatosModal() {
            const form = document.getElementById('form-nuevo-movimiento');
            if (form && !form.reportValidity()) return;

            const btn = document.getElementById('btn-guardar-mov-modal');
            const txtOriginal = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner animate-spin"></i><span>Guardando...</span>';
            }

            try {
                await guardarMovimiento(new Event('submit', { cancelable: true }));
                mostrarNotificacion('✅ Estudiante y movimiento registrados en la Base de Datos SQLite y Excel con éxito.', 'exito');
                cerrarModalNuevoMovimiento();
            } catch (err) {
                console.error("Error al guardar solo base de datos:", err);
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = txtOriginal;
                }
            }
        }

        async function guardarEImprimirDirectoModal() {
            const form = document.getElementById('form-nuevo-movimiento');
            if (form && !form.reportValidity()) return;

            await guardarMovimiento(new Event('submit', { cancelable: true }));

            setTimeout(() => {
                imprimirBoletaModalDirecta();
            }, 350);
        }

        function imprimirBoletaModalDirecta() {
            const cont = document.getElementById('contenedor-boleta-modal-costado');
            if (!cont) return;

            const nro = document.getElementById('modal-boleta-nro')?.innerText || '0000811';
            const printWin = window.open('', '_blank', 'width=950,height=750');
            if (!printWin) {
                window.print();
                return;
            }

            printWin.document.write(\`
                <!DOCTYPE html>
                <html lang="es">
                <head>
                    <meta charset="UTF-8">
                    <title>Boleta Oficial CETPRO N° \${nro}</title>
                    <link rel="stylesheet" href="/public/css/output.css">
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                    <style>
                        @media print {
                            body { margin: 0; padding: 10px; background: white !important; }
                            .no-print { display: none !important; }
                        }
                    </style>
                </head>
                <body class="bg-white p-4">
                    \${cont.outerHTML}
                    <script>
                        window.onload = function() {
                            setTimeout(() => {
                                window.print();
                                window.close();
                            }, 500);
                        };
                    <\\/script>
                </body>
                </html>
            \`);
            printWin.document.close();
        }
`;
    // Insert right before cerrarModalNuevoMovimiento
    const cerrarIdx = html.indexOf('function cerrarModalNuevoMovimiento');
    if (cerrarIdx !== -1) {
        html = html.slice(0, cerrarIdx) + helperCode + '\n' + html.slice(cerrarIdx);
        console.log('Inserted helper save and print functions.');
    }
}

// 8. Update keyboard shortcuts comment and handler (F2 -> abrirModalNuevoMovimiento('Estudiante'), Ctrl+M -> abrirModalNuevoMovimiento())
html = html.replace(
    /abrirModalNuevoMovimiento\('Estudiante', 'boleta'\)/g,
    "abrirModalNuevoMovimiento('Estudiante')"
);
html = html.replace(
    /abrirModalNuevoMovimiento\('', 'caja'\)/g,
    "abrirModalNuevoMovimiento()"
);

fs.writeFileSync(origPath, html, 'utf8');
console.log('SUCCESS: templates/index.html updated with original modal and flow!');
