#!/bin/bash

echo "🚀 File Ingestor - Inicialização Rápida"
echo

echo "📦 Instalando dependências..."
npm install

echo
echo "🚀 Iniciando deploy completo..."
npm run deploy

echo
echo "🧪 Executando teste do pipeline..."
npm run test

echo
echo "✅ Sistema pronto!"
echo
echo "📋 Comandos úteis:"
echo "  - Verificar saúde: npm run health"
echo "  - Upload manual: node examples/upload-example.js arquivo.txt"
echo "  - Limpar tudo: npm run teardown"
echo
