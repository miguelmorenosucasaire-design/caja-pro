const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Remove leftover WhatsApp functions
const waStart = `        // 2. Envío de Boleta por WhatsApp (1 Clic)`;
const waEnd = `            } catch(e) {\n                alert('Error al preparar el mensaje de WhatsApp.');\n            }\n        }`;

const idxWaStart = html.indexOf(waStart);
const idxWaEnd = html.indexOf(waEnd);

if (idxWaStart !== -1 && idxWaEnd !== -1) {
    html = html.substring(0, idxWaStart) + `        // Funciones de WhatsApp removidas según requerimiento institucional\n` + html.substring(idxWaEnd + waEnd.length);
    console.log('✓ WhatsApp helper functions removed');
} else {
    console.log('⚠ WhatsApp functions not found directly, checking regex');
    html = html.replace(/\/\/ 2\. Envío de Boleta por WhatsApp[\s\S]*?alert\('Error al preparar el mensaje de WhatsApp\.'\);\s*\}\s*\}/, '// Funciones de WhatsApp removidas según requerimiento institucional');
    console.log('✓ WhatsApp regex applied');
}

// 2. Add Modal Caja Chica Directo right after modal-nuevo-movimiento closing tag
const modalCajaChicaHtml = `
    <!-- ======================================================== -->
    <!-- MODAL DEDICADO: REGISTRAR OPERACIÓN EN CAJA CHICA        -->
    <!-- (Entradas y Salidas de Tesorería sin duplicar boleta)   -->
    <!-- ======================================================== -->
    <div id="modal-caja-chica-directo" class="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center hidden p-4 overflow-y-auto">
        <div class="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col my-auto">
            
            <!-- Header -->
            <div class="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-indigo-900/40">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center text-lg font-bold shadow-inner">
                        <i class="fa-solid fa-cash-register"></i>
                    </div>
                    <div>
                        <h3 class="font-extrabold text-base leading-tight">Registrar Operación en Caja Chica</h3>
                        <p class="text-xs text-indigo-200 mt-0.5">Control contable de ingresos y gastos (entradas y salidas de tesorería)</p>
                    </div>
                </div>
                <button type="button" onclick="cerrarModalCajaChicaDirecto()" class="text-slate-400 hover:text-white p-1 rounded-xl hover:bg-white/10 transition">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>

            <!-- Banner de acceso directo a Emitir Boleta de Estudiante -->
            <div class="bg-indigo-50 dark:bg-indigo-950/60 px-5 py-2.5 border-b border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                <span class="flex items-center gap-1.5">
                    <i class="fa-solid fa-circle-info text-indigo-500"></i>
                    <span>¿Desea registrar matrícula o cobrar a un alumno con boleta oficial?</span>
                </span>
                <button type="button" onclick="cerrarModalCajaChicaDirecto(); abrirModalEmitirBoleta();" class="text-indigo-600 dark:text-indigo-400 font-black hover:underline flex items-center gap-1 cursor-pointer">
                    <i class="fa-solid fa-receipt"></i>
                    <span>Abrir Emisor de Boletas</span>
                </button>
            </div>

            <!-- Formulario de Caja Chica -->
            <form id="form-caja-chica-directo" onsubmit="guardarMovimientoCajaChicaDirecto(event)" class="p-6 space-y-4 text-xs">
                
                <!-- 1. Tipo de Operación -->
                <div>
                    <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider text-[11px]">
                        Tipo de Operación *
                    </label>
                    <div class="grid grid-cols-2 gap-3">
                        <button type="button" id="btn-caja-tipo-ingreso" onclick="seleccionarTipoCajaDirecto('Ingreso')" class="py-2.5 px-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-extrabold flex items-center justify-center space-x-2 transition shadow-sm cursor-pointer">
                            <i class="fa-solid fa-circle-arrow-down text-emerald-600 dark:text-emerald-400 text-base"></i>
                            <span class="text-xs font-bold">🟢 INGRESO (Entrada de Dinero)</span>
                        </button>
                        <button type="button" id="btn-caja-tipo-egreso" onclick="seleccionarTipoCajaDirecto('Egreso')" class="py-2.5 px-4 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center space-x-2 transition hover:bg-rose-50 hover:text-rose-700 cursor-pointer">
                            <i class="fa-solid fa-circle-arrow-up text-rose-500 text-base"></i>
                            <span class="text-xs font-bold">🔴 EGRESO (Salida / Gasto)</span>
                        </button>
                    </div>
                    <input type="hidden" id="caja-directo-tipo" value="Ingreso">
                </div>

                <!-- 2. Concepto o Motivo de Caja Chica -->
                <div>
                    <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Concepto o Motivo del Movimiento *:
                    </label>
                    <input type="text" id="caja-directo-concepto" required placeholder="Ej: Compra de útiles de escritorio, materiales de limpieza, pago de servicios..." class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-sm">
                    <!-- Sugerencias rápidas de conceptos de caja chica -->
                    <div class="flex flex-wrap gap-1.5 pt-2">
                        <span class="text-[10px] text-slate-500 font-semibold self-center">Frecuentes:</span>
                        <button type="button" onclick="setConceptoCajaChica('Compra de útiles de escritorio')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">📝 Útiles</button>
                        <button type="button" onclick="setConceptoCajaChica('Materiales e insumos de limpieza')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">🧹 Limpieza</button>
                        <button type="button" onclick="setConceptoCajaChica('Pago de servicios públicos (Luz/Agua/Internet)')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">💡 Servicios</button>
                        <button type="button" onclick="setConceptoCajaChica('Mantenimiento y reparación de equipos')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">🔧 Mantenimiento</button>
                        <button type="button" onclick="setConceptoCajaChica('Fotocopias e impresiones de gestión')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">📄 Fotocopias</button>
                        <button type="button" onclick="setConceptoCajaChica('Refrigerios institucionales de coordinación')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">☕ Refrigerios</button>
                        <button type="button" onclick="setConceptoCajaChica('Ingreso de recursos propios de tesorería')" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer">💼 Ingreso Tesorería</button>
                    </div>
                </div>

                <!-- 3. Monto y Botones Rápidos -->
                <div class="bg-emerald-50/70 dark:bg-emerald-950/40 p-3.5 rounded-2xl border border-emerald-200/90 dark:border-emerald-900/60 space-y-2">
                    <div class="flex items-center justify-between">
                        <label class="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                            Monto de la Operación (S/.) *:
                        </label>
                        <span class="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">Botones de Monto Rápido:</span>
                    </div>
                    <div class="flex flex-col sm:flex-row items-center gap-3">
                        <div class="relative w-full sm:w-44 flex-shrink-0">
                            <span class="absolute left-3.5 top-2.5 text-slate-500 font-bold text-sm">S/.</span>
                            <input type="number" id="caja-directo-monto" step="0.50" min="0.10" required placeholder="0.00" class="w-full bg-white dark:bg-slate-900 border-2 border-emerald-400 dark:border-emerald-600 rounded-xl pl-9 pr-3 py-2 text-sm font-mono font-black text-emerald-700 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none shadow-sm">
                        </div>
                        <div class="flex flex-wrap gap-1.5 flex-1">
                            <button type="button" onclick="setMontoCajaChica(10)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-black shadow-2xs transition cursor-pointer">+S/10</button>
                            <button type="button" onclick="setMontoCajaChica(20)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-black shadow-2xs transition cursor-pointer">+S/20</button>
                            <button type="button" onclick="setMontoCajaChica(50)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-black shadow-2xs transition cursor-pointer">+S/50</button>
                            <button type="button" onclick="setMontoCajaChica(100)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-black shadow-2xs transition cursor-pointer">+S/100</button>
                            <button type="button" onclick="setMontoCajaChica(200)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-black shadow-2xs transition cursor-pointer">+S/200</button>
                            <button type="button" onclick="limpiarMontoCajaChica()" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-300 transition cursor-pointer">Limpiar</button>
                        </div>
                    </div>
                </div>

                <!-- 4. Responsable y N° Comprobante -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Responsable / Entregado a / Recibido de *:
                        </label>
                        <input type="text" id="caja-directo-responsable" required placeholder="Ej: Tesorería CETPRO / Nombre de la persona" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            N° Comprobante / Recibo de Caja Chica:
                        </label>
                        <input type="text" id="caja-directo-comprobante" placeholder="Ej: REC-001 o Factura N° 1245" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    </div>
                </div>

                <!-- 5. Fecha y Método de Pago -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fecha de la Operación *:</label>
                        <input type="date" id="caja-directo-fecha" required class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Método de Pago *:</label>
                        <select id="caja-directo-metodo" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                            <option value="Efectivo" selected>💵 Efectivo</option>
                            <option value="Billetera Digital">📱 Billetera Digital (Yape / Plin)</option>
                            <option value="Transferencia Bancaria">🏦 Transferencia Bancaria</option>
                        </select>
                    </div>
                </div>

                <!-- 6. Observaciones -->
                <div>
                    <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observaciones / Justificación:</label>
                    <textarea id="caja-directo-notas" rows="2" placeholder="Detalle adicional del gasto o ingreso de caja..." class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none custom-scrollbar"></textarea>
                </div>

                <!-- Botones de Acción -->
                <div class="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onclick="cerrarModalCajaChicaDirecto()" class="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                        Cancelar
                    </button>
                    <button type="submit" id="btn-submit-caja-directo" class="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black px-6 py-2.5 rounded-xl flex items-center space-x-2 shadow-lg hover:scale-105 active:scale-95 transition cursor-pointer">
                        <i class="fa-solid fa-floppy-disk"></i>
                        <span>Guardar Movimiento en Caja Chica</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

if (!html.includes('id="modal-caja-chica-directo"')) {
    const endMarker = `    <!-- ======================================================== -->\n    <!-- MODAL: REGISTRAR PAGO DE DEUDOR DIRECTO -->`;
    if (html.includes(endMarker)) {
        html = html.replace(endMarker, modalCajaChicaHtml + '\n' + endMarker);
        console.log('✓ Modal Caja Chica Directo inserted before Deudor Directo');
    } else {
        const altMarker = `<!-- ========================================================= -->\n    <!-- MODAL: EMITIR RECIBO A NUEVO ESTUDIANTE HOY`;
        if (html.includes(altMarker)) {
            html = html.replace(altMarker, modalCajaChicaHtml + '\n' + altMarker);
            console.log('✓ Modal Caja Chica Directo inserted before Nuevo Estudiante');
        } else {
            console.log('⚠ Marker for inserting Modal Caja Chica Directo not found directly');
        }
    }
}

// 3. JavaScript helper functions for both modals
const jsFunctions = `
        // =============================================================
        // CONTROL INTEGRADO DE EMITIR BOLETA Y REGISTRAR EN CAJA
        // =============================================================
        
        function abrirModalEmitirBoleta(modo = '') {
            if (modo === 'nuevo') {
                const inpNom = document.getElementById('form-nombre');
                const inpDni = document.getElementById('form-dni');
                const inpTel = document.getElementById('form-telefono');
                const inpNotas = document.getElementById('form-notas');
                if (inpNom) inpNom.value = '';
                if (inpDni) inpDni.value = '';
                if (inpTel) inpTel.value = '';
                if (inpNotas) inpNotas.value = '';
                const badge = document.getElementById('badge-estado-estudiante-modal');
                if (badge) {
                    badge.className = 'text-[10px] font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/60 px-2 py-0.5 rounded-md';
                    badge.innerHTML = '✦ Nuevo Estudiante: complete sus datos para emitir boleta';
                }
            }
            abrirModalNuevoMovimiento('Estudiante');
        }

        function alSeleccionarProfesorGrupoEnModal(val) {
            if (!val) return;
            const parts = val.split('|');
            const docente = parts[0];
            const carrera = parts[1];
            const turno = parts[2] || 'Tarde';

            const selDoc = document.getElementById('form-encargado');
            const selCarr = document.getElementById('form-carrera');
            const selTurno = document.getElementById('form-turno');
            const selGrp = document.getElementById('form-grupo');

            if (selCarr) selCarr.value = carrera;
            if (selTurno) selTurno.value = turno;
            if (selDoc) {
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
            if (selGrp && carrera) {
                for (let i = 0; i < selGrp.options.length; i++) {
                    if (selGrp.options[i].value.includes(docente) || selGrp.options[i].value.includes(carrera)) {
                        selGrp.selectedIndex = i;
                        break;
                    }
                }
            }

            const radios = document.querySelectorAll('input[name="check-turno-profesor-modal"]');
            radios.forEach(r => {
                r.checked = (r.value.toLowerCase() === turno.toLowerCase());
            });

            if (typeof actualizarBoletaModalEnVivo === 'function') {
                actualizarBoletaModalEnVivo();
            }
        }

        function seleccionarCheckTurnoProfesorModal(turno) {
            const selTurno = document.getElementById('form-turno');
            if (selTurno) selTurno.value = turno;
            if (typeof actualizarBoletaModalEnVivo === 'function') {
                actualizarBoletaModalEnVivo();
            }
        }

        function abrirModalCajaChicaDirecto() {
            const modal = document.getElementById('modal-caja-chica-directo');
            if (!modal) return;
            const inpFecha = document.getElementById('caja-directo-fecha');
            if (inpFecha) inpFecha.value = new Date().toISOString().split('T')[0];
            const inpMonto = document.getElementById('caja-directo-monto');
            if (inpMonto) inpMonto.value = '';
            const inpConcepto = document.getElementById('caja-directo-concepto');
            if (inpConcepto) inpConcepto.value = '';
            const inpResp = document.getElementById('caja-directo-responsable');
            if (inpResp) inpResp.value = 'Tesorería CETPRO';
            const inpComp = document.getElementById('caja-directo-comprobante');
            if (inpComp) inpComp.value = '';
            seleccionarTipoCajaDirecto('Ingreso');
            modal.classList.remove('hidden');
        }

        function cerrarModalCajaChicaDirecto() {
            const modal = document.getElementById('modal-caja-chica-directo');
            if (modal) modal.classList.add('hidden');
        }

        function seleccionarTipoCajaDirecto(tipo) {
            const inpTipo = document.getElementById('caja-directo-tipo');
            if (inpTipo) inpTipo.value = tipo;
            const btnIng = document.getElementById('btn-caja-tipo-ingreso');
            const btnEgr = document.getElementById('btn-caja-tipo-egreso');
            if (tipo === 'Ingreso') {
                if (btnIng) btnIng.className = 'py-2.5 px-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-extrabold flex items-center justify-center space-x-2 transition shadow-sm cursor-pointer';
                if (btnEgr) btnEgr.className = 'py-2.5 px-4 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center space-x-2 transition hover:bg-rose-50 hover:text-rose-700 cursor-pointer';
            } else {
                if (btnIng) btnIng.className = 'py-2.5 px-4 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center space-x-2 transition hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer';
                if (btnEgr) btnEgr.className = 'py-2.5 px-4 rounded-xl border-2 border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 font-extrabold flex items-center justify-center space-x-2 transition shadow-sm cursor-pointer';
            }
        }

        function setConceptoCajaChica(c) {
            const inp = document.getElementById('caja-directo-concepto');
            if (inp) inp.value = c;
        }

        function setMontoCajaChica(val) {
            const inp = document.getElementById('caja-directo-monto');
            if (inp) inp.value = Number(val).toFixed(2);
        }

        function limpiarMontoCajaChica() {
            const inp = document.getElementById('caja-directo-monto');
            if (inp) inp.value = '';
        }

        async function guardarMovimientoCajaChicaDirecto(e) {
            e.preventDefault();
            const btn = document.getElementById('btn-submit-caja-directo');
            const monto = parseFloat(document.getElementById('caja-directo-monto').value);
            if (!monto || monto <= 0) {
                alert("Por favor ingrese un monto válido mayor a cero.");
                return;
            }
            const tipo = document.getElementById('caja-directo-tipo').value;
            const concepto = document.getElementById('caja-directo-concepto').value.trim();
            const responsable = document.getElementById('caja-directo-responsable').value.trim();
            const comprobante = document.getElementById('caja-directo-comprobante').value.trim();
            const fecha = document.getElementById('caja-directo-fecha').value;
            const metodo = document.getElementById('caja-directo-metodo').value;
            const notas = document.getElementById('caja-directo-notas').value.trim();

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Guardando en Caja...</span>';
            }

            const payload = {
                tipo: tipo,
                estado: 'Pagado',
                rol: 'General',
                nombre: responsable,
                concepto: concepto,
                monto: monto,
                monto_total: monto,
                monto_abonado: (tipo === 'Ingreso' ? monto : 0),
                comprobante: comprobante || (tipo === 'Ingreso' ? '' : 'EGRESO-CAJA'),
                fecha: fecha,
                metodo_pago: metodo,
                notas: notas,
                carrera: 'General',
                grupo: 'General'
            };

            try {
                const res = await fetch('/api/movimientos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (data.success) {
                    cerrarModalCajaChicaDirecto();
                    await cargarTodo();
                    mostrarNotificacion('✅ Movimiento de ' + tipo + ' registrado en Caja Chica (S/. ' + monto.toFixed(2) + ')', 'exito');
                } else {
                    alert(data.error || "Error al registrar en Caja Chica");
                }
            } catch (err) {
                console.error(err);
                alert("Error de conexión al guardar movimiento en Caja Chica");
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i><span>Guardar Movimiento en Caja Chica</span>';
                }
            }
        }
`;

if (!html.includes('function abrirModalEmitirBoleta')) {
    const endScriptMarker = `</script>\n</body>`;
    html = html.replace(endScriptMarker, jsFunctions + '\n' + endScriptMarker);
    console.log('✓ JS functions added');
}

// 4. Update button onclicks:
// Top bar
html = html.replace(
    `<button onclick="abrirModalNuevoEstudianteRecibo()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">`,
    `<button onclick="abrirModalEmitirBoleta()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">`
);

html = html.replace(
    `<button onclick="abrirModalNuevoMovimiento()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">\n                            <i class="fa-solid fa-cash-register"></i>\n                            <span>+ Registrar en Caja (Ctrl+M)</span>`,
    `<button onclick="abrirModalCajaChicaDirecto()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center space-x-1.5 transition hover:scale-[1.02] active:scale-[0.98]">\n                            <i class="fa-solid fa-cash-register"></i>\n                            <span>+ Registrar en Caja (Ctrl+M)</span>`
);

// Caja Chica view buttons
html = html.replace(
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\n                                <i class="fa-solid fa-plus-circle"></i>\n                                <span>+ Registrar en Caja</span>`,
    `<button onclick="abrirModalCajaChicaDirecto()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\n                                <i class="fa-solid fa-plus-circle"></i>\n                                <span>+ Registrar en Caja</span>`
);

html = html.replace(
    `<button onclick="abrirModalNuevoMovimiento()" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">\n                                <i class="fa-solid fa-plus"></i>\n                                <span>Registrar en Caja</span>`,
    `<button onclick="abrirModalCajaChicaDirecto()" class="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-xs">\n                                <i class="fa-solid fa-plus"></i>\n                                <span>Registrar en Caja</span>`
);

// Estudiantes view button
html = html.replace(
    `<button onclick="abrirModalNuevoEstudianteRecibo()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\n                            <i class="fa-solid fa-user-plus"></i>\n                            <span>+ Registrar Nuevo Estudiante</span>`,
    `<button onclick="abrirModalEmitirBoleta('nuevo')" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center space-x-2 shadow-sm transition">\n                            <i class="fa-solid fa-user-plus"></i>\n                            <span>+ Registrar Nuevo Estudiante</span>`
);

// 5. Update Keydown listeners
html = html.replace(
    `            // F2 o Ctrl+M: Nuevo Movimiento\n            if (e.key === 'F2' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm')) {\n                e.preventDefault();\n                abrirModalNuevoMovimiento();\n            }`,
    `            // F2: Emitir Boleta con talonario en vivo al costado\n            if (e.key === 'F2') {\n                e.preventDefault();\n                abrirModalEmitirBoleta();\n            }\n            // Ctrl+M: Registrar Operación en Caja Chica\n            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm') {\n                e.preventDefault();\n                abrirModalCajaChicaDirecto();\n            }`
);

html = html.replace(
    `            // F2: Abrir modal de Nuevo Cobro / Boleta\n            if (e.key === 'F2') {\n                e.preventDefault();\n                abrirModalNuevoMovimiento();\n                return;\n            }`,
    `            // F2: Abrir modal de Emitir Boleta al Estudiante\n            if (e.key === 'F2') {\n                e.preventDefault();\n                abrirModalEmitirBoleta();\n                return;\n            }\n            // Ctrl+M: Abrir modal de Caja Chica\n            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm') {\n                e.preventDefault();\n                abrirModalCajaChicaDirecto();\n                return;\n            }`
);

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('✓ All integration steps completed successfully!');
