const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

console.log('Original length:', html.length);

// 1. WhatsApp in modal header
const waModalHeader = `<button type="button" onclick="enviarBoletaModalPorWhatsApp()" class="bg-green-600 hover:bg-green-500 text-white font-extrabold px-3 py-1.5 rounded-lg text-xs flex items-center space-x-1 shadow-sm transition hover:scale-105" title="Enviar Comprobante por WhatsApp al Estudiante">
                                    <i class="fa-brands fa-whatsapp text-sm"></i>
                                    <span>WhatsApp</span>
                                </button>`;
if (html.includes(waModalHeader)) {
    html = html.replace(waModalHeader, '');
    console.log('✔ waModalHeader removed');
} else {
    console.log('⚠ waModalHeader not found with exact match');
}

// 2. WhatsApp in modal footer
const waModalFooter = `<button type="button" onclick="enviarBoletaModalPorWhatsApp()" class="flex-1 bg-green-600 hover:bg-green-500 text-white font-extrabold py-2 px-3 rounded-xl text-xs flex items-center justify-center space-x-1.5 shadow-md hover:scale-105 active:scale-95 transition cursor-pointer" title="Enviar Comprobante por WhatsApp al Estudiante">
                                    <i class="fa-brands fa-whatsapp text-sm"></i>
                                    <span>WhatsApp</span>
                                </button>`;
if (html.includes(waModalFooter)) {
    html = html.replace(waModalFooter, '');
    console.log('✔ waModalFooter removed');
} else {
    console.log('⚠ waModalFooter not found with exact match');
}

// 3. Top bar PDF button
const topBarPdf = `                <!-- Exportar Hoja a PDF -->
                <button onclick="exportarHojaPDF()" title="Exportar la hoja seleccionada a documento PDF con membrete oficial" class="bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs">
                    <i class="fa-solid fa-file-pdf text-rose-600"></i>
                    <span class="hidden md:inline">PDF</span>
                </button>`;
if (html.includes(topBarPdf)) {
    html = html.replace(topBarPdf, '');
    console.log('✔ topBarPdf removed');
} else {
    console.log('⚠ topBarPdf not found with exact match');
}

// 4. Exportar a PDF in Caja Chica
const cajaPdf = `<button onclick="exportarHojaPDF()" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition">
                                    <i class="fa-solid fa-file-pdf text-rose-600"></i>
                                    <span>Exportar a PDF</span>
                                </button>`;
if (html.includes(cajaPdf)) {
    html = html.replace(cajaPdf, '');
    console.log('✔ cajaPdf removed');
} else {
    console.log('⚠ cajaPdf not found with exact match');
}

// 5. Exportar a PDF in Secciones detalle
const gruposPdf = `<button onclick="exportarHojaPDF()" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-sm">
                                    <i class="fa-solid fa-file-pdf text-rose-600"></i>
                                    <span>Exportar a PDF</span>
                                </button>`;
if (html.includes(gruposPdf)) {
    html = html.replace(gruposPdf, '');
    console.log('✔ gruposPdf removed');
} else {
    console.log('⚠ gruposPdf not found with exact match');
}

// 6. Header "Ir a Boleta / Imprimir" in Ficha Estudiante
const fichaIrBoleta = `<button type="button" onclick="irAFacturaDesdeFichaEstudiante()" class="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition shadow-sm" title="Ir directamente a la boleta oficial para visualizar sus datos e imprimir">
                        <i class="fa-solid fa-receipt"></i>
                        <span>Ir a Boleta / Imprimir</span>
                    </button>`;
if (html.includes(fichaIrBoleta)) {
    html = html.replace(fichaIrBoleta, '');
    console.log('✔ fichaIrBoleta removed');
} else {
    console.log('⚠ fichaIrBoleta not found with exact match');
}

// 7. Student card WhatsApp button & Boleta styling
const cardButtonsRegex = /<div class="grid grid-cols-2 gap-2">\s*<button onclick="imprimirBoletaDeEstudianteDirecto\(\$\{e\.id\}\)"[\s\S]*?<\/button>\s*<button onclick="enviarWhatsAppEstudianteDirecto\(\$\{e\.id\}\)"[\s\S]*?<\/button>\s*<\/div>/;
if (cardButtonsRegex.test(html)) {
    html = html.replace(cardButtonsRegex, `<button onclick="imprimirBoletaDeEstudianteDirecto(\${e.id})" class="w-full py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl text-xs flex items-center justify-center space-x-1.5 shadow-md shadow-emerald-600/25 transition transform active:scale-95" title="Abrir y visualizar boleta oficial con datos ya guardados">
                                <i class="fa-solid fa-receipt text-xs"></i>
                                <span>Ver Boleta (\${nroBoletaReg})</span>
                            </button>`);
    console.log('✔ student card WhatsApp removed and Boleta button adapted');
} else {
    console.log('⚠ cardButtonsRegex did not match');
}

// 8. Student table WhatsApp button
const tableWaRegex = /<!-- Botón WhatsApp Directo -->\s*<button onclick="enviarWhatsAppEstudianteDirecto\(\$\{e\.id\}\)"[\s\S]*?<\/button>/;
if (tableWaRegex.test(html)) {
    html = html.replace(tableWaRegex, '');
    console.log('✔ student table WhatsApp button removed');
} else {
    console.log('⚠ tableWaRegex did not match');
}

// 9. Global search WhatsApp button
const searchWaRegex = /<button type="button" onclick="enviarWhatsAppEstudianteDirecto\(\$\{e\.id\}\); document\.getElementById\('resultados-busqueda-global'\)\.classList\.add\('hidden'\);"[\s\S]*?<\/button>/;
if (searchWaRegex.test(html)) {
    html = html.replace(searchWaRegex, '');
    console.log('✔ search WhatsApp button removed');
} else {
    console.log('⚠ searchWaRegex did not match');
}

// 10. Table row "Boleta" in Ficha Estudiante history
const fichaRowBoleta = `<button type="button" onclick="irAFacturaDesdeFichaEstudiante(\${m.id})" class="ml-1.5 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold inline-flex items-center space-x-1 transition shadow-sm" title="Ir a la boleta oficial para visualizarla e imprimirla">
                                        <i class="fa-solid fa-receipt"></i>
                                        <span>Boleta</span>
                                    </button>`;
if (html.includes(fichaRowBoleta)) {
    html = html.replace(fichaRowBoleta, '');
    console.log('✔ fichaRowBoleta removed');
} else {
    console.log('⚠ fichaRowBoleta not found with exact match');
}

// 11. Abonos receipt link in Ficha Estudiante
const fichaAbonoLink = `<button type="button" onclick="irAFacturaDesdeFichaEstudiante(\${a.movimiento_id || a.id})" class="text-indigo-600 dark:text-indigo-400 hover:underline font-bold inline-flex items-center space-x-1" title="Ver comprobante oficial">
                                    <i class="fa-solid fa-receipt text-xs"></i>
                                    <span>\${a.comprobante || 'N° ' + String(a.id).padStart(7, '0')}</span>
                                </button>`;
const fichaAbonoStatic = `<span class="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center space-x-1">
                                    <i class="fa-solid fa-receipt text-indigo-600 dark:text-indigo-400 text-xs mr-1"></i>
                                    <span>\${a.comprobante || 'N° ' + String(a.id).padStart(7, '0')}</span>
                                </span>`;
if (html.includes(fichaAbonoLink)) {
    html = html.replace(fichaAbonoLink, fichaAbonoStatic);
    console.log('✔ fichaAbonoLink changed to static receipt number');
} else {
    console.log('⚠ fichaAbonoLink not found with exact match');
}

// 12. Remove Bitácora Oficial de Notas y Actividades Desarrolladas
const bitacoraRegex = /<!-- Bitácora de Actividades y Notas Pedagógicas de Clase -->[\s\S]*?<\/table>\s*<\/div>\s*<\/div>/;
if (bitacoraRegex.test(html)) {
    html = html.replace(bitacoraRegex, '<!-- Bitácora retirada a requerimiento institucional -->');
    console.log('✔ Bitácora oficial de notas retirada con éxito');
} else {
    console.log('⚠ bitacoraRegex did not match');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Finished writing templates/index.html');
