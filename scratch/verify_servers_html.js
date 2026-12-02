const http = require('http');

function checkHtml(port) {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:' + port + '/', res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          port,
          hasOriginalModal: data.includes('Registrar Movimiento / Estudiante & Emisión Directa'),
          hasBadgeBoleta: data.includes('Boleta al Costado'),
          hasOriginalVoucher: data.includes('id="modal-recibo-original"'),
          hasCopiaVoucher: data.includes('id="modal-recibo-copia"'),
          hasModulo1y2: data.includes('Módulo 1 y Módulo 2'),
          noModulo3: !data.includes("setConceptoRapidoModal('Módulo III')")
        });
      });
    });
  });
}

Promise.all([checkHtml(5000), checkHtml(5050)]).then(res => {
  console.log(JSON.stringify(res, null, 2));
});
