@echo off
chcp 65001 >nul
title EduCaja Pro - MODO DEMO (Pruebas de Usuario y Test)
cd /d "%~dp0"
cls
echo ===============================================================================
echo     CETPRO SAN MIGUEL - EDUCAJA PRO [VERSIÓN DEMO DE PRUEBAS]
echo     Entorno 100%% Aislado — Tus datos reales NO se modifican
echo     Base Demo: demo\caja_demo.db ^| Puerto: 5050
echo ===============================================================================
echo.
echo [1/3] Verificando entorno de ejecucion...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] No se encontro Node.js instalado en este equipo.
    pause
    exit /b 1
)

echo [2/3] Iniciando servidor DEMO en http://127.0.0.1:5050 ...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5050 ^| findstr LISTENING') do taskkill /f /pid %%a >nul 2>&1

start /b "" node server.js --demo

echo [3/3] Abriendo version DEMO en su navegador web...
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:5050"

echo.
echo ===============================================================================
echo  ENTORNO DEMO ACTIVO Y OPERANDO CORRECTAMENTE
echo.
echo  * ENLACE DEMO    : http://127.0.0.1:5050
echo  * ENLACE REAL    : http://127.0.0.1:5000 (intacto y aislado)
echo.
echo  * Datos de Prueba: 16 Estudiantes ficticios (DNI 90000001 - 90000016)
echo                     7 Docentes, 7 Grupos, 20 Movimientos y 3 Deudores Demo
echo  * Boton Reset    : Usa "Reiniciar Datos Demo" en la barra superior morada
echo                     o ejecuta "npm run demo:reset" cuando quieras restaurar.
echo  * Tests E2E Demo : Ejecuta "npm run test:demo" para correr las pruebas.
echo.
echo  * Para cerrar el servidor DEMO, cierra esta ventana.
echo ===============================================================================
echo.
cmd /k
