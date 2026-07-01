@echo off
chcp 65001 >nul
setlocal

if "%~1"=="" (
    echo Arraste um video MP4 sobre este arquivo .bat
    echo Ou use: converter.bat "C:\caminho\video.mp4"
    pause
    exit /b 1
)

if not exist "%~dp0.env" (
    echo.
    echo Configure sua chave OpenAI primeiro:
    echo   1. Copie .env.example para .env
    echo   2. Coloque sua OPENAI_API_KEY dentro
    echo.
    pause
    exit /b 1
)

python "%~dp0processar.py" "%~1"
if errorlevel 1 (
    echo.
    echo Falha no processamento.
    pause
    exit /b 1
)

echo.
echo Pronto! MP3 e TXT gerados na mesma pasta do video.
pause
