@echo off
title Consultorio

echo Verificando Python...
python --version
if errorlevel 1 (
    echo.
    echo ERRO: Python nao encontrado.
    echo Baixe em: https://www.python.org/downloads/
    echo.
    pause
    exit
)

pip show flask >nul 2>&1
if errorlevel 1 (
    echo Instalando dependencias pela primeira vez...
    pip install flask python-dotenv --quiet
) else (
    pip show dotenv >nul 2>&1
    if errorlevel 1 (
        pip install python-dotenv --quiet
    )
)

echo.
echo Sistema iniciando...
echo Acesse: http://localhost:5000
echo.
echo IMPORTANTE: mantenha esta janela aberta enquanto estiver usando.
echo Para encerrar, feche esta janela.
echo.

start "" http://localhost:5000
python app.py

pause
