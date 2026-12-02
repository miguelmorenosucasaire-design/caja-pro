const http = require('http');

function check(port) {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:' + port + '/', res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          port,
          hasBuscadorHeader: data.includes('id="buscador-global-header"'),
          hasContenedorBuscador: data.includes('id="contenedor-buscador-global"'),
          hasRegistrarEnCaja: data.includes('Registrar en Caja'),
          hasBtnNuevo: data.includes('fa-plus-circle') && data.includes('>Nuevo</span>')
        });
      });
    });
  });
}

Promise.all([check(5000), check(5050)]).then(res => {
  console.log(JSON.stringify(res, null, 2));
});
