# Script de Build para Produção - Hostinger
# PowerShell Script para compilar o projeto Next.js

Write-Host "🚀 Compilando projeto para produção na Hostinger..." -ForegroundColor Cyan
Write-Host ""

# Verificar se Node.js está instalado
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js encontrado: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js não encontrado! Instale o Node.js primeiro." -ForegroundColor Red
    exit 1
}

# Verificar se npm está instalado
try {
    $npmVersion = npm --version
    Write-Host "✅ npm encontrado: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ npm não encontrado! Instale o npm primeiro." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "📦 Instalando dependências..." -ForegroundColor Yellow
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Erro ao instalar dependências!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🔨 Criando build de produção..." -ForegroundColor Yellow
$env:NODE_ENV = "production"
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Erro ao criar build!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "✅ Build criado com sucesso!" -ForegroundColor Green
Write-Host ""

# Verificar se a pasta .next foi criada
if (Test-Path ".next") {
    Write-Host "✅ Pasta .next criada" -ForegroundColor Green
    
    # Mostrar tamanho da pasta .next
    $nextSize = (Get-ChildItem -Path ".next" -Recurse | Measure-Object -Property Length -Sum).Sum / 1MB
    Write-Host "📊 Tamanho do build: $([math]::Round($nextSize, 2)) MB" -ForegroundColor Cyan
} else {
    Write-Host "⚠️  Pasta .next não encontrada!" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "📋 Próximos passos:" -ForegroundColor Cyan
Write-Host "1. Os arquivos estão prontos para upload" -ForegroundColor White
Write-Host "2. Envie os arquivos listados em deploy-files.txt via FTP/SSH" -ForegroundColor White
Write-Host "3. No servidor, crie o arquivo .env baseado em .env.example" -ForegroundColor White
Write-Host "4. No servidor, execute: npm install --production" -ForegroundColor White
Write-Host "5. No servidor, execute: npm run production (ou configure PM2)" -ForegroundColor White
Write-Host ""
Write-Host "📖 Veja o guia completo em DEPLOY_HOSTINGER.md" -ForegroundColor Cyan
Write-Host ""

