const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

// 1. Add sorting selector to Caja Chica filter bar
const filterEncargadoRegex = /(<select id="filtro-encargado"[\s\S]*?<\/select>)/;
if (filterEncargadoRegex.test(html) && !html.includes('id="filtro-caja-orden"')) {
    const ordenSelectHtml = `\n                        <select id="filtro-caja-orden" onchange="filtrarMovimientos()" class="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-none">
                            <option value="recientes">⏱️ Orden: Más recientes primero (Mayor a Menor)</option>
                            <option value="antiguos">⏱️ Orden: Más antiguos primero</option>
                            <option value="az">🔤 Orden: Estudiante (A - Z)</option>
                            <option value="za">🔤 Orden: Estudiante (Z - A)</option>
                            <option value="monto_mayor">💰 Orden: Mayor Monto (S/.)</option>
                            <option value="monto_menor">💰 Orden: Menor Monto (S/.)</option>
                        </select>`;
    html = html.replace(filterEncargadoRegex, `$1${ordenSelectHtml}`);
    console.log('✔ filtro-caja-orden added to Caja Chica filter bar');
}

// 2. Update renderTablaMovimientos TD for Concepto & Notas
const renderMovRegex = /<td class="py-3 px-4">\s*<span class="text-slate-800 font-medium">\$\{m\.concepto\}<\/span>[\s\S]*?<td class="py-3 px-4 text-right font-black/;
if (renderMovRegex.test(html)) {
    const newTdHtml = `<td class="py-3 px-4">
                            <!-- Concepto limpio (sin duplicar carrera) -->
                            \${(() => {
                                let cLimpio = (m.concepto || 'Módulo 1').trim();
                                if (m.carrera && cLimpio.toLowerCase().includes(m.carrera.toLowerCase())) {
                                    cLimpio = cLimpio.replace(new RegExp(m.carrera, 'gi'), '').replace(/[()\\-]/g, '').trim();
                                }
                                if (!cLimpio) cLimpio = 'Módulo 1';

                                let nLimpia = '';
                                if (m.notas) {
                                    let n = m.notas.trim();
                                    if (n.includes(' - ')) {
                                        n = n.split(' - ').slice(1).join(' - ').trim();
                                    }
                                    const esDuplicado = (m.carrera && n.toLowerCase().includes(m.carrera.toLowerCase())) ||
                                                        (m.concepto && n.toLowerCase() === m.concepto.toLowerCase()) ||
                                                        (n.startsWith('(') && n.endsWith(')'));
                                    const tieneObsImportante = /debe|cuenta|saldo|yape|plin|recib|titulaci|certif|capacitaci/i.test(n);
                                    if (tieneObsImportante || (!esDuplicado && n.length > 0)) {
                                        nLimpia = n;
                                    }
                                }
                                return \`<span class="text-slate-800 dark:text-slate-100 font-bold">\${cLimpio}</span>
                                \${nLimpia ? \`<div class="text-[10px] text-amber-800 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300 rounded px-1.5 py-0.5 mt-0.5 inline-block border border-amber-200/60 font-medium"><i class="fa-regular fa-note-sticky mr-1 text-amber-500"></i>\${nLimpia}</div>\` : ''}
                                \${m.comprobante ? \`<span class="block text-[10px] text-slate-400 font-mono">Comp: \${m.comprobante}</span>\` : ''}\`;
                            })()}
                        </td>
                        <td class="py-3 px-4 text-right font-black`;
    html = html.replace(renderMovRegex, newTdHtml);
    console.log('✔ TD Concepto and Notas cleaned up');
} else {
    console.log('⚠ renderMovRegex did not match');
}

// 3. Update filtrarMovimientos sorting
const sortInFiltrarRegex = /(function filtrarMovimientos\(\) \{[\s\S]*?renderTablaMovimientos\()(filtrados)(\);[\s\S]*?\})/;
if (sortInFiltrarRegex.test(html)) {
    const newSortLogic = `$1(() => {
                const orden = document.getElementById('filtro-caja-orden')?.value || 'recientes';
                const sorted = [...filtrados];
                sorted.sort((a, b) => {
                    if (orden === 'az') {
                        return (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' });
                    } else if (orden === 'za') {
                        return (b.nombre || '').localeCompare(a.nombre || '', 'es', { sensitivity: 'base' });
                    } else if (orden === 'monto_mayor') {
                        return (Number(b.monto) || 0) - (Number(a.monto) || 0);
                    } else if (orden === 'monto_menor') {
                        return (Number(a.monto) || 0) - (Number(b.monto) || 0);
                    } else if (orden === 'antiguos') {
                        const fA = a.fecha || '0000-00-00';
                        const fB = b.fecha || '0000-00-00';
                        if (fA !== fB) return fA.localeCompare(fB);
                        return (a.id || 0) - (b.id || 0);
                    } else {
                        // Por defecto: Más recientes primero (Mayor a Menor cronológico)
                        const fA = a.fecha || '0000-00-00';
                        const fB = b.fecha || '0000-00-00';
                        if (fA !== fB) return fB.localeCompare(fA);
                        return (b.id || 0) - (a.id || 0);
                    }
                });
                return sorted;
            })()$3`;
    html = html.replace(sortInFiltrarRegex, newSortLogic);
    console.log('✔ sort logic embedded inside filtrarMovimientos');
} else {
    console.log('⚠ sortInFiltrarRegex did not match');
}

fs.writeFileSync('templates/index.html', html, 'utf8');
console.log('Templates successfully updated!');
