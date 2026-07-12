@echo off
title Consultorio

echo Verificando Python...
python --version
if errorlevel 1 (
    echo.
    echo ERRO: Python nao encontrado.
    echo.
    echo Solucao:
    echo 1. Acesse https://www.python.org/downloads/
    echo 2. Baixe e instale o Python
    echo 3. IMPORTANTE: marque a opcao "Add Python to PATH"
    echo    que aparece na primeira tela da instalacao
    echo 4. Apos instalar, tente abrir este arquivo novamente
    echo.
    pause
    exit
)

echo Verificando Flask...
pip show flask >nul 2>&1
if errorlevel 1 (
    echo Instalando Flask pela primeira vez, aguarde...
    pip install flask
    if errorlevel 1 (
        echo.
        echo ERRO ao instalar Flask.
        echo Verifique sua conexao com a internet e tente novamente.
        pause
        exit
    )
)

echo.
echo Sistema iniciando...
echo Acesse no navegador: http://localhost:5000
echo.
echo IMPORTANTE: mantenha esta janela aberta enquanto estiver usando.
echo Para encerrar, feche esta janela.
echo.

start "" http://localhost:5000
python app.py

echo.
echo Sistema encerrado.
pause
