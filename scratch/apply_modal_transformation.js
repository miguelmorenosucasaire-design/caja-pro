const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Update Header of modal-nuevo-movimiento
const targetHeader = `<h3 class="font-extrabold text-base text-white">Registrar Movimiento / Estudiante & Emisión Directa</h3>
                            <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                                <i class="fa-solid fa-bolt"></i> Boleta al Costado
                            </span>
                        </div>
                        <p class="text-[11px] text-slate-300">Completa los datos en la izquierda y la boleta oficial se llena y emite automáticamente en tiempo real a la derecha.</p>`;

const newHeader = `<h3 class="font-extrabold text-base text-white">Emitir Boleta Oficial y Recibo al Estudiante</h3>
                            <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                                <i class="fa-solid fa-bolt"></i> Boleta en Vivo al Costado
                            </span>
                        </div>
                        <p class="text-[11px] text-slate-300">Registro de nuevo estudiante o cobro a estudiante registrado con emisión simultánea de boleta oficial en tiempo real al costado.</p>`;

// 2. Update DNI & Celular colors on Original Voucher in modal
const targetOriginalDniCel = `<span class="text-[9px] text-slate-700 whitespace-nowrap ml-1">(DNI: <span id="modal-boleta-dni" class="font-mono font-bold">--------</span> - Cel: <span id="modal-boleta-telefono" class="font-mono font-bold">---------</span>)</span>`;
const newOriginalDniCel = `<span class="text-[9.5px] whitespace-nowrap ml-1 font-bold tracking-tight bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded shadow-2xs">(<span class="text-rose-600 font-extrabold">DNI:</span> <span id="modal-boleta-dni" class="font-mono font-black text-blue-900">--------</span> &bull; <span class="text-emerald-600 font-extrabold">Cel:</span> <span id="modal-boleta-telefono" class="font-mono font-black text-blue-900">---------</span>)</span>`;

// 3. Update DNI & Celular colors on Copia Voucher in modal
const targetCopiaDniCel = `<span class="text-[9px] text-[#1e40af] whitespace-nowrap ml-1">(DNI: <span id="copia-modal-boleta-dni" class="font-mono font-bold">--------</span> - Cel: <span id="copia-modal-boleta-telefono" class="font-mono font-bold">---------</span>)</span>`;
const newCopiaDniCel = `<span class="text-[9.5px] whitespace-nowrap ml-1 font-bold tracking-tight bg-blue-50/70 border border-blue-200 px-1.5 py-0.5 rounded shadow-2xs">(<span class="text-blue-700 font-extrabold">DNI:</span> <span id="copia-modal-boleta-dni" class="font-mono font-black text-blue-950">--------</span> &bull; <span class="text-indigo-600 font-extrabold">Cel:</span> <span id="copia-modal-boleta-telefono" class="font-mono font-black text-blue-950">---------</span>)</span>`;

// 4. Update Section 2 in modal-nuevo-movimiento to include Teacher Group & Shift Chips
const targetSeccion2 = `<!-- 2. SECCIÓN POR GRUPO Y ENCARGADO DE ESA CLASE -->
                    <div class="bg-indigo-50/50 dark:bg-indigo-950/40 p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-900/60 space-y-2.5">
                        <div class="flex items-center space-x-2 text-indigo-900 dark:text-indigo-300 font-bold text-[11px] uppercase tracking-wider">
                            <i class="fa-solid fa-users-rectangle text-indigo-600 dark:text-indigo-400"></i>
                            <span>2. Sección por Grupo y Encargado de esa Clase</span>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Grupo o Sección</label>
                                <select id="form-grupo" onchange="alCambiarGrupoEnModal(); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs text-slate-900 dark:text-white shadow-sm">
                                    <option value="General">General / Institucional</option>
                                </select>
                            </div>

                            <div>
                                <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Docente / Encargado de la Clase</label>
                                <select id="form-encargado" onchange="alCambiarDocenteEncargadoEnModal(); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs text-slate-900 dark:text-white shadow-sm">
                                    <option value="General">General / Institucional</option>
                                </select>
                            </div>
                        </div>
                    </div>`;

const newSeccion2 = `<!-- 2. SECCIÓN POR GRUPO Y ENCARGADO DE ESA CLASE -->
                    <div class="bg-indigo-50/60 dark:bg-indigo-950/40 p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 space-y-2.5">
                        <div class="flex items-center justify-between text-indigo-900 dark:text-indigo-300 font-bold text-[11px] uppercase tracking-wider">
                            <span class="flex items-center space-x-2">
                                <i class="fa-solid fa-chalkboard-user text-indigo-600 dark:text-indigo-400"></i>
                                <span>2. Grupo (Docente Encargado y Especialidad)</span>
                            </span>
                            <span class="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">Seleccionar Profesor</span>
                        </div>

                        <div>
                            <select id="form-grupo-profesor" onchange="alSeleccionarProfesorGrupoEnModal(this.value); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border-2 border-indigo-400 dark:border-indigo-600 rounded-xl px-3.5 py-2 text-xs font-bold text-indigo-950 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-sm">
                                <option value="">-- Seleccionar Grupo por Docente Encargado y Especialidad --</option>
                                <option value="MAMANI CHOQUE, Edgar René|Computación e Informática|Noche">Prof. MAMANI CHOQUE, Edgar René — Computación e Informática (Turno Noche)</option>
                                <option value="YANARICO MAMANI, Yony Fernando|Computación e Informática|Tarde">Prof. YANARICO MAMANI, Yony Fernando — Computación e Informática (Turno Tarde)</option>
                                <option value="QUISPE COAQUIPA, Magda|Computación e Informática|Sábado">Prof. QUISPE COAQUIPA, Magda — Computación e Informática (Turno Sábado)</option>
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

                        <!-- OPCIONES DE TURNO EN QUE TRABAJA EL PROFESOR (CHECKBOXES / RADIOS) -->
                        <div>
                            <span class="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 block mb-1">
                                ✓ Opciones de Turno en que trabaja el profesor (Marcar opción):
                            </span>
                            <div class="flex flex-wrap gap-2" id="nef-chips-turnos-modal">
                                <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-2xs">
                                    <input type="radio" name="check-turno-profesor-modal" value="Mañana" onchange="seleccionarCheckTurnoProfesorModal('Mañana'); actualizarBoletaModalEnVivo();" class="text-indigo-600 focus:ring-indigo-500">
                                    <span>Mañana</span>
                                </label>
                                <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-2xs">
                                    <input type="radio" name="check-turno-profesor-modal" value="Tarde" checked onchange="seleccionarCheckTurnoProfesorModal('Tarde'); actualizarBoletaModalEnVivo();" class="text-indigo-600 focus:ring-indigo-500">
                                    <span>Tarde</span>
                                </label>
                                <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-2xs">
                                    <input type="radio" name="check-turno-profesor-modal" value="Noche" onchange="seleccionarCheckTurnoProfesorModal('Noche'); actualizarBoletaModalEnVivo();" class="text-indigo-600 focus:ring-indigo-500">
                                    <span>Noche</span>
                                </label>
                                <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-2xs">
                                    <input type="radio" name="check-turno-profesor-modal" value="Sábado" onchange="seleccionarCheckTurnoProfesorModal('Sábado'); actualizarBoletaModalEnVivo();" class="text-indigo-600 focus:ring-indigo-500">
                                    <span>Sábado</span>
                                </label>
                                <label class="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-2xs">
                                    <input type="radio" name="check-turno-profesor-modal" value="Virtual" onchange="seleccionarCheckTurnoProfesorModal('Virtual'); actualizarBoletaModalEnVivo();" class="text-indigo-600 focus:ring-indigo-500">
                                    <span>Virtual</span>
                                </label>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Grupo o Sección</label>
                                <select id="form-grupo" onchange="alCambiarGrupoEnModal(); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs text-slate-900 dark:text-white shadow-sm">
                                    <option value="General">General / Institucional</option>
                                </select>
                            </div>

                            <div>
                                <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Docente / Encargado de la Clase</label>
                                <select id="form-encargado" onchange="alCambiarDocenteEncargadoEnModal(); actualizarBoletaModalEnVivo();" class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs text-slate-900 dark:text-white shadow-sm">
                                    <option value="General">General / Institucional</option>
                                </select>
                            </div>
                        </div>
                    </div>`;

// Check CRLF or LF
const norm = (s) => s.replace(/\r\n/g, '\n');

if (norm(html).includes(norm(targetHeader))) {
    html = html.replace(targetHeader, newHeader);
    console.log('✓ Header updated');
} else {
    console.log('⚠ targetHeader not matched exactly, trying regex');
    html = html.replace(/<h3 class="font-extrabold text-base text-white">Registrar Movimiento \/ Estudiante & Emisión Directa<\/h3>[\s\S]*?<p class="text-\[11px\] text-slate-300">Completa los datos en la izquierda y la boleta oficial se llena y emite automáticamente en tiempo real a la derecha\.<\/p>/,
        newHeader);
    console.log('✓ Header regex applied');
}

if (norm(html).includes(norm(targetOriginalDniCel))) {
    html = html.replace(targetOriginalDniCel, newOriginalDniCel);
    console.log('✓ Original DNI/Celular colors updated');
} else {
    console.log('⚠ targetOriginalDniCel not matched directly');
}

if (norm(html).includes(norm(targetCopiaDniCel))) {
    html = html.replace(targetCopiaDniCel, newCopiaDniCel);
    console.log('✓ Copia DNI/Celular colors updated');
} else {
    console.log('⚠ targetCopiaDniCel not matched directly');
}

if (norm(html).includes(norm(targetSeccion2))) {
    html = html.replace(targetSeccion2, newSeccion2);
    console.log('✓ Section 2 updated with teacher selector & shift checks');
} else {
    console.log('⚠ targetSeccion2 not matched directly, checking why');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Base replacements finished.');
