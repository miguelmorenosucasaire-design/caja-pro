const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Move #contenedor-grupos-tabla outside of #grid-grupos and add toggle in filter bar
const targetFilterBar = `<select id="filtro-grupos-turno" onchange="cargarGrupos()" class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                                <option value="">Todos los Turnos</option>
                                <option value="Mañana">Turno Mañana</option>
                                <option value="Tarde">Turno Tarde</option>
                                <option value="Noche">Turno Noche</option>
                            </select>
                        </div>
                    </div>`;

const replacementFilterBar = `<select id="filtro-grupos-turno" onchange="cargarGrupos()" class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                                <option value="">Todos los Turnos</option>
                                <option value="Mañana">Turno Mañana</option>
                                <option value="Tarde">Turno Tarde</option>
                                <option value="Noche">Turno Noche</option>
                            </select>
                        </div>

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
                        </div>
                    </div>`;

if (html.includes(targetFilterBar)) {
    html = html.replace(targetFilterBar, replacementFilterBar);
    console.log('✔ Filter bar view toggle added');
} else {
    console.log('⚠ targetFilterBar not found');
}

// 2. Un-nest #contenedor-grupos-tabla from #grid-grupos
const targetGridAndTable = `                    <!-- Contenedor Cuadrícula de Tarjetas de Grupos -->
                    <div id="grid-grupos" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div class="col-span-3 text-center py-12 text-slate-400">Cargando secciones por grupo...</div>

                <!-- Vista Tabla de Secciones y Grupos -->
                <div id="contenedor-grupos-tabla" class="hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th class="py-3 px-4">N°</th>
                                    <th class="py-3 px-4">Grupo / Sección</th>
                                    <th class="py-3 px-4">Carrera / Especialidad</th>
                                    <th class="py-3 px-4">Turno</th>
                                    <th class="py-3 px-4">Docente Encargado</th>
                                    <th class="py-3 px-4 text-center">Alumnos</th>
                                    <th class="py-3 px-4 text-right">Recaudación (S/.)</th>
                                    <th class="py-3 px-4 text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="tabla-grupos-body" class="divide-y divide-slate-100 dark:divide-slate-800">
                            </tbody>
                        </table>
                    </div>
                </div>
                    </div>`;

const unnestedGridAndTable = `                    <!-- Contenedor Cuadrícula de Tarjetas de Grupos -->
                    <div id="grid-grupos" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div class="col-span-3 text-center py-12 text-slate-400">Cargando secciones por grupo...</div>
                    </div>

                    <!-- Vista Tabla de Secciones y Grupos -->
                    <div id="contenedor-grupos-tabla" class="hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden mt-4">
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                                    <tr>
                                        <th class="py-3 px-4">N°</th>
                                        <th class="py-3 px-4">Grupo / Sección</th>
                                        <th class="py-3 px-4">Carrera / Especialidad</th>
                                        <th class="py-3 px-4">Turno</th>
                                        <th class="py-3 px-4">Docente Encargado</th>
                                        <th class="py-3 px-4 text-center">Alumnos</th>
                                        <th class="py-3 px-4 text-right">Recaudación (S/.)</th>
                                        <th class="py-3 px-4 text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody id="tabla-grupos-body" class="divide-y divide-slate-100 dark:divide-slate-800">
                                </tbody>
                            </table>
                        </div>
                    </div>`;

if (html.includes(targetGridAndTable)) {
    html = html.replace(targetGridAndTable, unnestedGridAndTable);
    console.log('✔ unnestedGridAndTable succeeded');
} else {
    console.log('⚠ targetGridAndTable not found');
}

// 3. Update cargarGrupos to update badge-grupos-count
const targetCargarGrupos = `renderGrupos(gruposGlobales);
                renderDashboardGrupos(gruposGlobales);`;
const replacementCargarGrupos = `renderGrupos(gruposGlobales);
                renderDashboardGrupos(gruposGlobales);
                const bCount = document.getElementById('badge-grupos-count');
                if (bCount) bCount.textContent = gruposGlobales.length;`;

if (html.includes(targetCargarGrupos)) {
    html = html.replace(targetCargarGrupos, replacementCargarGrupos);
    console.log('✔ badge-grupos-count update added to cargarGrupos');
} else {
    console.log('⚠ targetCargarGrupos not found');
}

// 4. Add cambiarVistaGrupos function
const fnCambiarVistaGrupos = `
        function cambiarVistaGrupos(modo) {
            const grid = document.getElementById('grid-grupos');
            const tabla = document.getElementById('contenedor-grupos-tabla');
            const btnTarjetas = document.getElementById('btn-vista-grupos-tarjetas');
            const btnTabla = document.getElementById('btn-vista-grupos-tabla');

            if (modo === 'tabla') {
                if (grid) grid.classList.add('hidden');
                if (tabla) tabla.classList.remove('hidden');
                if (btnTabla) {
                    btnTabla.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs cursor-pointer";
                }
                if (btnTarjetas) {
                    btnTarjetas.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer";
                }
            } else {
                if (grid) grid.classList.remove('hidden');
                if (tabla) tabla.classList.add('hidden');
                if (btnTarjetas) {
                    btnTarjetas.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs cursor-pointer";
                }
                if (btnTabla) {
                    btnTabla.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer";
                }
            }
        }
`;

if (!html.includes('function cambiarVistaGrupos')) {
    html = html.replace('function filtrarGrupos() {', fnCambiarVistaGrupos + '\n        function filtrarGrupos() {');
    console.log('✔ cambiarVistaGrupos function injected');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Done modifying templates/index.html for Grupos');
