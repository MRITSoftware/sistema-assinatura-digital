# Script de Build sem Standalone (mais rápido para debug)

Write-Host "🧹 Limpando cache e builds antigos..." -ForegroundColor Yellow
if (Test-Path ".next") {
    Remove-Item -Recurse -Force .next
    Write-Host "✅ Cache limpo" -ForegroundColor Green
}

Write-Host ""
Write-Host "🔨 Criando build (sem standalone, mais rápido)..." -ForegroundColor Cyan

# Criar config temporário sem standalone
$tempConfig = Get-Content "next.config.js" -Raw
$newConfig = $tempConfig -replace "output: 'standalone',", "// output: 'standalone', // Temporariamente desabilitado"

$newConfig | Out-File -FilePath "next.config.js.temp" -Encoding UTF8

# Backup do original
Copy-Item "next.config.js" "next.config.js.backup"

# Usar config temporário
$newConfig | Out-File -FilePath "next.config.js" -Encoding UTF8

Write-Host "📦 Executando build..." -ForegroundColor Yellow
npm run build

$buildSuccess = $LASTEXITCODE -eq 0

# Restaurar config original
Copy-Item "next.config.js.backup" "next.config.js" -Force
Remove-Item "next.config.js.backup"

if ($buildSuccess) {
    Write-Host ""
    Write-Host "✅ Build criado com sucesso!" -ForegroundColor Green
    Write-Host "📌 Nota: O build foi feito sem standalone para agilizar." -ForegroundColor Cyan
    Write-Host "   Para produção na Hostinger, você pode manter sem standalone ou habilitar novamente." -ForegroundColor Cyan
} else {
    Write-Host ""
    Write-Host "❌ Build falhou. Verifique os erros acima." -ForegroundColor Red
}

