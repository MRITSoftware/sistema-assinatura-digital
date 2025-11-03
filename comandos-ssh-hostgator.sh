#!/bin/bash
# Script para executar via SSH na Hostgator
# Copie e cole estes comandos no terminal SSH da Hostgator

echo "🔧 Corrigindo permissões..."
cd public_html/esign

# Corrigir permissões
find . -type d -exec chmod 755 {} \;
find . -type f -exec chmod 644 {} \;
chmod -R 755 .next

echo "✅ Permissões corrigidas!"
echo ""

echo "📦 Verificando Node.js..."
node --version
npm --version

echo ""
echo "📥 Instalando dependências..."
npm install --production

echo ""
echo "🚀 Iniciando servidor Next.js com PM2..."
npm install -g pm2
pm2 start npm --name "esign" -- run production
pm2 save

echo ""
echo "✅ Servidor iniciado!"
echo "Verifique com: pm2 list"
echo "Veja logs com: pm2 logs esign"

