const http = require('http');

function check(port) {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:' + port + '/', res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          port,
          hasMultiSelectCode: data.includes('SELECCIÓN MÚLTIPLE SIN CARRERA'),
          placeholderClean: data.includes('Ej: Módulo 1 y Módulo 2, Certificado, Constancia, FUT...')
        });
      });
    });
  });
}

Promise.all([check(5000), check(5050)]).then(res => console.log(JSON.stringify(res, null, 2)));
