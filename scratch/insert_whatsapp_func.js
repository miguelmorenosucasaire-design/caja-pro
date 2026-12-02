const fs = require('fs');

let html = fs.readFileSync('templates/index.html', 'utf8');

const whatsAppFunc = `
        function enviarBoletaModalPorWhatsApp() {
            const nro = (document.getElementById('modal-boleta-nro')?.innerText || document.getElementById('modal-campo-nro')?.innerText || '0000811').trim();
            const estudiante = (document.getElementById('modal-boleta-estudiante')?.innerText || document.getElementById('modal-campo-estudiante')?.innerText || 'Estudiante').trim();
            const dni = (document.getElementById('modal-boleta-dni')?.innerText || document.getElementById('modal-campo-dni')?.innerText || '').trim();
            const carrera = (document.getElementById('modal-boleta-carrera')?.innerText || document.getElementById('modal-campo-carrera')?.innerText || 'Especialidad Técnica').trim();
            const concepto = (document.getElementById('modal-boleta-concepto')?.innerText || document.getElementById('modal-campo-concepto')?.innerText || 'Cuota Institucional').trim();
            const monto = (document.getElementById('modal-boleta-monto')?.innerText || document.getElementById('modal-campo-monto')?.innerText || '0.00').trim();
            const fecha = (document.getElementById('modal-boleta-fecha')?.innerText || document.getElementById('modal-campo-fecha')?.innerText || new Date().toLocaleDateString('es-PE')).trim();

            const inputTel = document.getElementById('form-telefono') || document.getElementById('form-est-telefono') || document.getElementById('input-mov-telefono');
            let telefono = inputTel ? inputTel.value.replace(/[^0-9]/g, '') : '';
            if (telefono && telefono.length === 9) telefono = '51' + telefono;

            if (!telefono) {
                const telPrompt = prompt('Ingrese el número de celular del estudiante (9 dígitos) para enviar la boleta por WhatsApp:', '');
                if (telPrompt) {
                    telefono = telPrompt.replace(/[^0-9]/g, '');
                    if (telefono.length === 9) telefono = '51' + telefono;
                }
            }

            const mensaje = 
\`🏛️ *CETPRO MICAELA BASTIDAS PUYUCAWA*
📋 *BOLETA OFICIAL DE PAGO N° \${nro}*
━━━━━━━━━━━━━━━━━━━━━
👤 *Estudiante:* \${estudiante}
\${dni ? \`🪪 *DNI:* \${dni}\\n\` : ''}🎓 *Especialidad:* \${carrera}
📅 *Fecha:* \${fecha}
🏷️ *Concepto:* \${concepto}
💵 *Monto Cancelado:* S/. \${monto}
✅ *Estado:* REGISTRADO Y CANCELADO (Libro de Caja Oficial)
━━━━━━━━━━━━━━━━━━━━━
_Comprobante digital emitido automáticamente por el Sistema EduCaja Pro._\`;

            const url = telefono ? \`https://wa.me/\${telefono}?text=\${encodeURIComponent(mensaje)}\` : \`https://wa.me/?text=\${encodeURIComponent(mensaje)}\`;
            window.open(url, '_blank');
        }
`;

const marker = 'function imprimirBoletaModalDirecta()';
const idx = html.indexOf(marker);
if (idx !== -1) {
    const openBrace = html.indexOf('{', idx);
    let d = 0, p = openBrace, end = -1;
    while (p < html.length) {
        if (html[p] === '{') d++;
        else if (html[p] === '}') {
            d--;
            if (d === 0) { end = p + 1; break; }
        }
        p++;
    }
    html = html.slice(0, end) + whatsAppFunc + html.slice(end);
    fs.writeFileSync('templates/index.html', html, 'utf8');
    console.log('Successfully inserted enviarBoletaModalPorWhatsApp.');
} else {
    console.error('Marker not found!');
    process.exit(1);
}
