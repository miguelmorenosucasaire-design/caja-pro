const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Give the right column in modal-nuevo-movimiento the ID 'columna-boleta-modal'
const targetColRight = `<!-- COLUMNA DERECHA ("AL COSTADITO") (lg:col-span-6 xl:col-span-6): TALONARIO OFICIAL DUAL (1 HOJA) -->
                <div class="lg:col-span-6 xl:col-span-6 p-3 sm:p-4 bg-slate-100/90 dark:bg-slate-950/90 flex flex-col justify-between space-y-3 overflow-y-auto custom-scrollbar border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">`;

const replacementColRight = `<!-- COLUMNA DERECHA ("AL COSTADITO") (lg:col-span-6 xl:col-span-6): TALONARIO OFICIAL DUAL (1 HOJA) -->
                <div id="columna-boleta-modal" class="lg:col-span-6 xl:col-span-6 p-3 sm:p-4 bg-slate-100/90 dark:bg-slate-950/90 flex flex-col justify-between space-y-3 overflow-y-auto custom-scrollbar border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">`;

if (html.includes(targetColRight)) {
    html = html.replace(targetColRight, replacementColRight);
    console.log('✔ columna-boleta-modal id assigned');
} else {
    console.log('⚠ targetColRight not found with exact match');
}

// 2. Enhance the "¿Desea Emitir / Imprimir Boleta Oficial?" UI to be larger and more spacious
const targetEmitirBox = `<!-- SELECTOR INTERACTIVO: ¿DESEA EMITIR / IMPRIMIR BOLETA OFICIAL? -->
                    <div class="bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 dark:from-indigo-950/40 dark:via-sky-950/30 dark:to-emerald-950/40 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800/80 shadow-xs space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center space-x-2">
                                <span class="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                                    <i class="fa-solid fa-receipt"></i>
                                </span>
                                <div>
                                    <label class="block font-black text-slate-800 dark:text-slate-100 text-[11px] uppercase tracking-wider">
                                        ¿Desea Emitir / Imprimir Boleta Oficial?
                                    </label>
                                    <span class="text-[10px] text-slate-500 dark:text-slate-400">Elige si deseas emitir la boleta física o solo registrar en la base de datos</span>
                                </div>
                            </div>
                            <div class="flex items-center space-x-1.5 flex-shrink-0">
                                <button type="button" id="btn-toggle-emitir-boleta-si" onclick="seleccionarOpcionEmisionBoleta(true)" class="px-3 py-1.5 rounded-lg border-2 border-indigo-600 bg-indigo-600 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-xs transition">
                                    <i class="fa-solid fa-check"></i>
                                    <span>SÍ, Con Boleta</span>
                                </button>
                                <button type="button" id="btn-toggle-emitir-boleta-no" onclick="seleccionarOpcionEmisionBoleta(false)" class="px-3 py-1.5 rounded-lg border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[11px] flex items-center gap-1 shadow-xs transition hover:bg-slate-50">
                                    <span>Solo Guardar</span>
                                </button>
                            </div>
                        </div>`;

const replacementEmitirBox = `<!-- SELECTOR INTERACTIVO: ¿DESEA EMITIR / IMPRIMIR BOLETA OFICIAL? (INTERFAZ AMPLIADA) -->
                    <div class="bg-gradient-to-r from-indigo-50/95 via-sky-50/90 to-emerald-50/95 dark:from-indigo-950/70 dark:via-sky-950/50 dark:to-emerald-950/70 p-4 sm:p-5 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 shadow-md space-y-3">
                        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div class="flex items-center space-x-3">
                                <span class="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-sky-600 text-white flex items-center justify-center text-base font-black shadow-md flex-shrink-0">
                                    <i class="fa-solid fa-receipt"></i>
                                </span>
                                <div>
                                    <label class="block font-black text-slate-900 dark:text-white text-xs sm:text-sm uppercase tracking-wider">
                                        ¿Desea Emitir / Imprimir Boleta Oficial?
                                    </label>
                                    <span class="text-xs text-slate-600 dark:text-slate-300 font-medium">Elige si deseas emitir la boleta física oficial o únicamente registrar el movimiento en el sistema</span>
                                </div>
                            </div>
                            <div class="flex items-center space-x-2 flex-shrink-0">
                                <button type="button" id="btn-toggle-emitir-boleta-si" onclick="seleccionarOpcionEmisionBoleta(true)" class="px-4 py-2.5 rounded-xl border-2 border-indigo-600 bg-indigo-600 text-white font-black text-xs flex items-center gap-1.5 shadow-md hover:bg-indigo-500 transition cursor-pointer">
                                    <i class="fa-solid fa-check text-sm"></i>
                                    <span>SÍ, Con Boleta Oficial</span>
                                </button>
                                <button type="button" id="btn-toggle-emitir-boleta-no" onclick="seleccionarOpcionEmisionBoleta(false)" class="px-4 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 shadow-sm transition hover:bg-slate-100 cursor-pointer">
                                    <span>Solo Guardar</span>
                                </button>
                            </div>
                        </div>`;

if (html.includes(targetEmitirBox)) {
    html = html.replace(targetEmitirBox, replacementEmitirBox);
    console.log('✔ Box ¿Desea Emitir Boleta? updated with larger interface');
} else {
    console.log('⚠ targetEmitirBox not found with exact match');
}

// 3. Add prominent DNI search input in modal-nuevo-movimiento
const targetSelectEstudiante = `<div id="contenedor-seleccion-estudiante" class="space-y-1">
                            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                                Buscar Estudiante Registrado (autocompleta sus datos):
                            </label>
                            <select id="select-estudiante-modal" onchange="alSeleccionarEstudianteEnModal(this.value); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none shadow-sm">
                                <option value="">-- Seleccionar Estudiante Registrado o Escribir Manual Abajo --</option>
                            </select>
                        </div>`;

const replacementSelectEstudiante = `<div id="contenedor-seleccion-estudiante" class="space-y-2">
                            <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                                <span class="flex items-center space-x-1.5">
                                    <i class="fa-solid fa-id-card text-sky-500"></i>
                                    <span>Buscar Estudiante Registrado por DNI o Nombre:</span>
                                </span>
                                <span class="text-[10px] text-slate-400 font-normal">Autocompleta nombre, carrera, turno y grupo</span>
                            </label>
                            
                            <div class="relative">
                                <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs"></i>
                                <input type="text" id="input-buscar-estudiante-dni" maxlength="15" oninput="buscarEstudiantePorDniEnModal(this.value)" placeholder="🔍 Ingresar o Buscar por DNI del Estudiante..." class="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border-2 border-sky-300 dark:border-sky-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none shadow-sm">
                            </div>

                            <select id="select-estudiante-modal" onchange="alSeleccionarEstudianteEnModal(this.value); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none shadow-sm">
                                <option value="">-- Seleccionar Estudiante Registrado o Buscar por DNI arriba --</option>
                            </select>
                        </div>`;

if (html.includes(targetSelectEstudiante)) {
    html = html.replace(targetSelectEstudiante, replacementSelectEstudiante);
    console.log('✔ Search by DNI input added to modal-nuevo-movimiento');
} else {
    console.log('⚠ targetSelectEstudiante not found with exact match');
}

// 4. Update imprimirBoletaDeEstudianteDirecto to show ONLY the boleta
const targetImprimirBoletaSolo = `// 3. Abrir el modal de emisión / comprobante oficial
                const modal = document.getElementById('modal-nuevo-movimiento');
                if (modal) modal.classList.remove('hidden');`;

const replacementImprimirBoletaSolo = `// 3. Abrir el modal de emisión / comprobante oficial en MODO SOLO BOLETA
                const modal = document.getElementById('modal-nuevo-movimiento');
                if (modal) modal.classList.remove('hidden');

                // Mostrar SOLAMENTE la boletita limpia (ocultar formulario de edición y expandir boleta)
                const formCol = document.getElementById('form-nuevo-movimiento');
                const colBoleta = document.getElementById('columna-boleta-modal');
                if (formCol) formCol.classList.add('hidden');
                if (colBoleta) {
                    colBoleta.classList.remove('lg:col-span-6', 'xl:col-span-6');
                    colBoleta.classList.add('lg:col-span-12', 'xl:col-span-12', 'max-w-2xl', 'mx-auto');
                }`;

if (html.includes(targetImprimirBoletaSolo)) {
    html = html.replace(targetImprimirBoletaSolo, replacementImprimirBoletaSolo);
    console.log('✔ imprimirBoletaDeEstudianteDirecto updated for SOLO BOLETA mode');
} else {
    console.log('⚠ targetImprimirBoletaSolo not found with exact match');
}

// 5. Update abrirModalNuevoMovimiento & cerrarModalNuevoMovimiento to restore 2 columns
const targetAbrirModalMov = `function abrirModalNuevoMovimiento(rolPreseleccionado = null) {
            modoEdicionMovimiento = false;
            movimientoEditandoId = null;`;

const replacementAbrirModalMov = `function abrirModalNuevoMovimiento(rolPreseleccionado = null) {
            modoEdicionMovimiento = false;
            movimientoEditandoId = null;

            // Asegurar que ambas columnas (formulario y boleta) sean visibles
            const formCol = document.getElementById('form-nuevo-movimiento');
            const colBoleta = document.getElementById('columna-boleta-modal');
            if (formCol) formCol.classList.remove('hidden');
            if (colBoleta) {
                colBoleta.classList.remove('lg:col-span-12', 'xl:col-span-12', 'max-w-2xl', 'mx-auto');
                colBoleta.classList.add('lg:col-span-6', 'xl:col-span-6');
            }`;

if (html.includes(targetAbrirModalMov)) {
    html = html.replace(targetAbrirModalMov, replacementAbrirModalMov);
    console.log('✔ abrirModalNuevoMovimiento restores both columns');
} else {
    console.log('⚠ targetAbrirModalMov not found with exact match');
}

// 6. In cerrarModalNuevoMovimiento restore both columns
const targetCerrarModalMov = `function cerrarModalNuevoMovimiento() {
            const modal = document.getElementById('modal-nuevo-movimiento');
            if (modal) modal.classList.add('hidden');`;

const replacementCerrarModalMov = `function cerrarModalNuevoMovimiento() {
            const modal = document.getElementById('modal-nuevo-movimiento');
            if (modal) modal.classList.add('hidden');

            const formCol = document.getElementById('form-nuevo-movimiento');
            const colBoleta = document.getElementById('columna-boleta-modal');
            if (formCol) formCol.classList.remove('hidden');
            if (colBoleta) {
                colBoleta.classList.remove('lg:col-span-12', 'xl:col-span-12', 'max-w-2xl', 'mx-auto');
                colBoleta.classList.add('lg:col-span-6', 'xl:col-span-6');
            }`;

if (html.includes(targetCerrarModalMov)) {
    html = html.replace(targetCerrarModalMov, replacementCerrarModalMov);
    console.log('✔ cerrarModalNuevoMovimiento restores both columns');
} else {
    console.log('⚠ targetCerrarModalMov not found with exact match');
}

// 7. Inject buscarEstudiantePorDniEnModal function
const fnBuscarDni = `
        function buscarEstudiantePorDniEnModal(query) {
            if (!query) return;
            const qTrim = String(query).trim().toLowerCase();
            const ests = typeof estudiantesGlobales !== 'undefined' ? estudiantesGlobales : [];
            const encontrado = ests.find(e => {
                const d = String(e.dni || '').trim().toLowerCase();
                return d && (d === qTrim || (qTrim.length >= 4 && d.startsWith(qTrim)));
            }) || ests.find(e => {
                const nom = (e.nombre || '').toLowerCase();
                return qTrim.length >= 3 && nom.includes(qTrim);
            });

            if (encontrado) {
                const sel = document.getElementById('select-estudiante-modal');
                if (sel) sel.value = encontrado.id;
                alSeleccionarEstudianteEnModal(encontrado.id);
                actualizarBoletaModalEnVivo();
            }
        }
`;

if (!html.includes('function buscarEstudiantePorDniEnModal')) {
    html = html.replace('function alSeleccionarEstudianteEnModal', fnBuscarDni + '\n        function alSeleccionarEstudianteEnModal');
    console.log('✔ buscarEstudiantePorDniEnModal injected');
}

// 8. Update poblarSelectorEstudiantesModal to show DNI in options
const targetPoblarEst = `sel.innerHTML = '<option value="">-- Seleccionar Estudiante Registrado o Escribir Manual Abajo --</option>' +
                lista.map(e => \`<option value="\${e.id}">\${e.nombre} - \${e.carrera} (\${e.turno || 'General'})\${e.grupo ? ' [' + e.grupo + ']' : ''}</option>\`).join('');`;

const replacementPoblarEst = `sel.innerHTML = '<option value="">-- Seleccionar Estudiante Registrado o Buscar por DNI arriba --</option>' +
                lista.map(e => \`<option value="\${e.id}">[DNI: \${e.dni || 'Sin DNI'}] \${e.nombre} - \${e.carrera} (\${e.turno || 'General'})\${e.grupo ? ' [' + e.grupo + ']' : ''}</option>\`).join('');`;

if (html.includes(targetPoblarEst)) {
    html = html.replace(targetPoblarEst, replacementPoblarEst);
    console.log('✔ poblarSelectorEstudiantesModal updated with DNI in options');
} else {
    console.log('⚠ targetPoblarEst not found with exact match');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Finished updating frontend modals in templates/index.html');
