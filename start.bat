@echo off
echo Iniciando servidor de Lampistería...
echo.

REM Verificar si Node.js está instalado
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo Node.js no está instalado.
    echo Descarga e instala Node.js desde: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

REM Instalar dependencias si no existen
if not exist "node_modules" (
    echo Instalando dependencias...
    npm install ws
)

echo Iniciando servidor...
start "Lampistería" node server.js

echo Esperando que el servidor inicie...
timeout /t 2 /nobreak >nul

echo Abriendo navegador...
start http://localhost:3000

echo.
echo Servidor iniciado en http://localhost:3000
echo.
echo Para detener el servidor: cierra esta ventana o pulsa Ctrl+C en la consola.
pause
