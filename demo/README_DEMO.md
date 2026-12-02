# Versión DEMO — EduCaja Pro (Pruebas de Usuario y QA Test)

Esta versión Demo funciona en un entorno **100% aislado** de los datos reales de producción. Puedes probar todas las funciones (emitir boletas, registrar alumnos, movimientos de caja chica, cobro de deudas, exportación a Excel/PDF, respaldos y cierres anuales) sin ningún riesgo de alterar `caja_institucional.db` ni el Excel oficial.

## Cómo iniciar el Modo Demo

### Opción 1: Doble clic (Windows)
Ejecuta **`INICIAR_DEMO.bat`** en la raíz del proyecto. Se abrirá automáticamente en `http://127.0.0.1:5050`.

### Opción 2: Terminal / Línea de Comandos
```bash
npm run demo
```
(El sistema detecta `--demo`, abre el puerto `5050` y trabaja exclusivamente dentro de la carpeta `demo/`.)

> Puedes tener abiertos al mismo tiempo **Producción (`http://127.0.0.1:5000`)** y **Demo (`http://127.0.0.1:5050`)** sin conflictos.

---

## Datos Ficticios Precargados en la Demo

- **Institución Demo:** `CETPRO SAN MIGUEL · VERSIÓN DEMO DE PRUEBAS`
- **16 Estudiantes Demo:** DNIs correlativos `90000001` hasta `90000016` (celulares `999000001`–`999000016`).
- **7 Docentes y 7 Grupos** (Mañana, Tarde, Noche y Sábado).
- **20 Movimientos:** Boletas `0000001`–`0000017` (incluye boleta anulada `0000012` y 3 gastos de Caja Chica).
- **3 Deudores Activos** listos para probar abonos parciales y cancelación total.

---

## Cómo Reiniciar los Datos Demo

- **Desde la pantalla web:** Haz clic en el botón **`🔄 Reiniciar Datos Demo`** ubicado en la barra morada superior (`MODO DEMO`).
- **Desde terminal:**
  ```bash
  npm run demo:reset
  ```

---

## Cómo Ejecutar la Suite de Pruebas Automatizadas (Tests Demo)

```bash
npm run test:demo
```
Este test levanta una instancia Demo temporal aislada, verifica la integridad SHA-256 de la base real (garantizando 0 cambios en producción), prueba emisión de boletas, movimientos de caja chica, pago de deudores, exportación de Excel Demo, creación de backup y restauración limpia del Demo.
