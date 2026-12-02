const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8').replace(/\r\n/g, '\n');

// 1. In modal-nuevo-estudiante-factura, add group-profesor selector and check-turno options
const targetNefBar = `                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Especialidad / Carrera (*):</label>
                        <select id="modal-nef-carrera" required onchange="actualizarDocenteSugeridoNuevoEstudiante()" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="Corte y Ensamblaje">Corte y Ensamblaje (Confección Textil)</option>
                            <option value="Computación e Informática">Computación e Informática</option>
                            <option value="Peluquería y Barbería">Peluquería y Barbería (Cosmetología)</option>
                            <option value="Electricidad y Electrónica">Electricidad y Electrónica</option>
                            <option value="Mecánica Automotriz">Mecánica Automotriz</option>
                            <option value="Mecánica de Motos">Mecánica de Motos</option>
                            <option value="Carpintería Metálica">Carpintería Metálica</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Turno (*):</label>
                        <select id="modal-nef-turno" required onchange="actualizarDocenteSugeridoNuevoEstudiante()" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="Tarde">Turno Tarde</option>
                            <option value="Mañana">Turno Mañana</option>
                            <option value="Noche">Turno Noche</option>
                            <option value="Sábado">Turno Sábado</option>
                        </select>
                    </div>
                </div>

                <!-- BARRITA DE SELECCIÓN DE DOCENTE ENCARGADO -->
                <div>
                    <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                        <span class="flex items-center space-x-1.5">
                            <i class="fa-solid fa-chalkboard-user text-indigo-500"></i>
                            <span>Docente / Profesor Encargado (*):</span>
                        </span>
                        <span class="text-[10px] text-slate-400 font-normal">Asignación automática o selección manual</span>
                    </label>
                    <div class="relative">
                        <select id="modal-nef-docente" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-sm">
                            <option value="">-- Seleccionar Docente Encargado --</option>
                        </select>
                    </div>
                </div>`;

const replacementNefBar = `                <!-- SELECCIÓN DE GRUPO POR NOMBRE DE PROFESOR Y TURNO -->
                <div class="bg-indigo-50/60 dark:bg-indigo-950/40 p-3.5 rounded-2xl border border-indigo-200 dark:border-indigo-800 space-y-2.5">
                    <div>
                        <label class="block font-extrabold text-indigo-950 dark:text-indigo-200 mb-1 flex items-center justify-between text-xs">
                            <span class="flex items-center space-x-1.5">
                                <i class="fa-solid fa-chalkboard-user text-indigo-600 dark:text-indigo-400"></i>
                                <span>Grupo (Conformado por Docentes Encargados y Especialidad) (*):</span>
                            </span>
                            <span class="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">Seleccionar Profesor</span>
                        </label>
                        <select id="modal-nef-grupo-profesor" onchange="alSeleccionarProfesorGrupoNuevoEst(this.value)" class="w-full bg-white dark:bg-slate-900 border-2 border-indigo-400 dark:border-indigo-600 rounded-xl px-3.5 py-2.5 text-xs font-bold text-indigo-950 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-sm">
                            <option value="">-- Seleccionar Grupo por Docente --</option>
                            <option value="FLORES LLANO, Liz Elvira|Corte y Ensamblaje|Mañana">Prof. FLORES LLANO, Liz Elvira — Confección Textil / Corte (Turno Mañana)</option>
                            <option value="CHURA MAMANI, René Prudencio|Corte y Ensamblaje|Tarde">Prof. CHURA MAMANI, René Prudencio — Confección Textil / Corte (Turno Tarde)</option>
                            <option value="LARICO CANAHUIRE, Teófilo|Corte y Ensamblaje|Noche">Prof. LARICO CANAHUIRE, Teófilo — Confección Textil / Corte (Turno Noche)</option>
                            <option value="CHURA COAQUIPA, Magda|Computación e Informática|Tarde">Prof. CHURA COAQUIPA, Magda — Computación e Informática (Turno Tarde)</option>
                            <option value="CHURA COAQUIPA, Magda|Computación e Informática|Mañana">Prof. CHURA COAQUIPA, Magda — Computación e Informática (Turno Mañana)</option>
                            <option value="CHURA COAQUIPA, Magda|Computación e Informática|Virtual">Prof. CHURA COAQUIPA, Magda — Computación e Informática (Turno Virtual)</option>
                            <option value="CHURA COAQUIPA, Magda|Computación e Informática|Sábado">Prof. CHURA COAQUIPA, Magda — Computación e Informática (Turno Sábado)</option>
                            <option value="AYNA CABRERA, Alejandrina|Peluquería y Barbería|Mañana">Prof. AYNA CABRERA, Alejandrina — Peluquería y Barbería (Turno Mañana)</option>
                            <option value="CCOLLA VILLANUEVA, María Azucena|Peluquería y Barbería|Tarde">Prof. CCOLLA VILLANUEVA, María Azucena — Peluquería y Barbería (Turno Tarde)</option>
                            <option value="GUTIERREZ LOZA, Fidela|Peluquería y Barbería|Noche">Prof. GUTIERREZ LOZA, Fidela — Peluquería y Barbería (Turno Noche)</option>
                            <option value="MAQUERA GIL, Aníbal Bruno|Mecánica de Motos|Mañana">Prof. MAQUERA GIL, Aníbal Bruno — Mecánica de Motos (Turno Mañana)</option>
                            <option value="VELASQUEZ VILCA, Edgar|Mecánica Automotriz|Tarde">Prof. VELASQUEZ VILCA, Edgar — Mecánica Automotriz (Turno Tarde)</option>
                            <option value="HUANCA CASTRO, Serafín|Electricidad y Electrónica|Tarde">Prof. HUANCA CASTRO, Serafín — Electricidad y Electrónica (Turno Tarde)</option>
                            <option value="CCOSI QUENAYA, Cesáreo Julio|Carpintería Metálica|Tarde">Prof. CCOSI QUENAYA, Cesáreo Julio — Carpintería Metálica (Turno Tarde)</option>
                            <option value="PAREDES FELICIANO, Eloy Valerio|Sin Asignar (Pendiente)|Mañana">Prof. PAREDES FELICIANO, Eloy Valerio — Dirección Institucional / General</option>
                        </select>
                    </div>

                    <!-- OPCIONES PARA CHECK SEGÚN SU NOMBRE Y TURNO EN QUE TRABAJAN -->
                    <div>
                        <span class="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 block mb-1">
                            ✓ Opciones de Turno en que trabaja el profesor (Marcar opción):
                        </span>
                        <div class="flex flex-wrap gap-2" id="nef-chips-turnos">
                            <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs">
                                <input type="radio" name="check-turno-profesor" value="Mañana" onchange="seleccionarCheckTurnoProfesor('Mañana')" class="text-indigo-600 focus:ring-indigo-500">
                                <span>Mañana</span>
                            </label>
                            <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs">
                                <input type="radio" name="check-turno-profesor" value="Tarde" checked onchange="seleccionarCheckTurnoProfesor('Tarde')" class="text-indigo-600 focus:ring-indigo-500">
                                <span>Tarde</span>
                            </label>
                            <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs">
                                <input type="radio" name="check-turno-profesor" value="Noche" onchange="seleccionarCheckTurnoProfesor('Noche')" class="text-indigo-600 focus:ring-indigo-500">
                                <span>Noche</span>
                            </label>
                            <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs">
                                <input type="radio" name="check-turno-profesor" value="Sábado" onchange="seleccionarCheckTurnoProfesor('Sábado')" class="text-indigo-600 focus:ring-indigo-500">
                                <span>Sábado</span>
                            </label>
                            <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs">
                                <input type="radio" name="check-turno-profesor" value="Virtual" onchange="seleccionarCheckTurnoProfesor('Virtual')" class="text-indigo-600 focus:ring-indigo-500">
                                <span>Virtual</span>
                            </label>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Especialidad / Carrera (*):</label>
                        <select id="modal-nef-carrera" required onchange="actualizarDocenteSugeridoNuevoEstudiante()" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="Corte y Ensamblaje">Corte y Ensamblaje</option>
                            <option value="Computación e Informática">Computación e Informática</option>
                            <option value="Peluquería y Barbería">Peluquería y Barbería</option>
                            <option value="Electricidad y Electrónica">Electricidad y Electrónica</option>
                            <option value="Mecánica Automotriz">Mecánica Automotriz</option>
                            <option value="Mecánica de Motos">Mecánica de Motos</option>
                            <option value="Carpintería Metálica">Carpintería Metálica</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Turno (*):</label>
                        <select id="modal-nef-turno" required onchange="actualizarDocenteSugeridoNuevoEstudiante()" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="Tarde">Turno Tarde</option>
                            <option value="Mañana">Turno Mañana</option>
                            <option value="Noche">Turno Noche</option>
                            <option value="Sábado">Turno Sábado</option>
                            <option value="Virtual">Turno Virtual</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Docente Encargado (*):</label>
                        <select id="modal-nef-docente" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="">-- Seleccionar Docente --</option>
                        </select>
                    </div>
                </div>`;

if (html.includes(targetNefBar)) {
    html = html.replace(targetNefBar, replacementNefBar);
    console.log('✔ modal-nuevo-estudiante-factura updated with teacher group & shift checks');
} else {
    console.log('⚠ targetNefBar not found');
}

// 2. Add JavaScript helper functions for teacher group & shift selection
const fnNefHelpers = `
        function alSeleccionarProfesorGrupoNuevoEst(val) {
            if (!val) return;
            const parts = val.split('|');
            const docente = parts[0];
            const carrera = parts[1];
            const turno = parts[2] || 'Tarde';

            const selDoc = document.getElementById('modal-nef-docente');
            const selCarr = document.getElementById('modal-nef-carrera');
            const selTurno = document.getElementById('modal-nef-turno');

            if (selCarr) selCarr.value = carrera;
            if (selTurno) selTurno.value = turno;
            if (selDoc) {
                // Seleccionar o agregar el docente si no estuviera
                let encontrado = false;
                for (let i = 0; i < selDoc.options.length; i++) {
                    if (selDoc.options[i].value === docente) {
                        selDoc.selectedIndex = i;
                        encontrado = true;
                        break;
                    }
                }
                if (!encontrado) {
                    const opt = document.createElement('option');
                    opt.value = docente;
                    opt.textContent = docente;
                    selDoc.appendChild(opt);
                    selDoc.value = docente;
                }
            }

            // Marcar el radio de turno correspondiente
            const radios = document.querySelectorAll('input[name="check-turno-profesor"]');
            radios.forEach(r => {
                r.checked = (r.value.toLowerCase() === turno.toLowerCase());
            });
        }

        function seleccionarCheckTurnoProfesor(turno) {
            const selTurno = document.getElementById('modal-nef-turno');
            if (selTurno) {
                selTurno.value = turno;
            }
            if (typeof actualizarDocenteSugeridoNuevoEstudiante === 'function') {
                actualizarDocenteSugeridoNuevoEstudiante();
            }
        }
`;

if (!html.includes('function alSeleccionarProfesorGrupoNuevoEst')) {
    html = html.replace('function abrirModalNuevoEstudianteRecibo() {', fnNefHelpers + '\n        function abrirModalNuevoEstudianteRecibo() {');
    console.log('✔ alSeleccionarProfesorGrupoNuevoEst helper injected');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('All student modal enhancements applied successfully!');
