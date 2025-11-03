# Script de Upload para Hostinger via SCP
# PowerShell script para fazer upload dos arquivos para o servidor

param(
    [Parameter(Mandatory=$true)]
    [string]$Host = "",
    
    [Parameter(Mandatory=$true)]
    [string]$User = "",
    
    [Parameter(Mandatory=$false)]
    [string]$Port = "22",
    
    [Parameter(Mandatory=$false)]
    [string]$RemotePath = "public_html/esign"
)

Write-Host "🚀 Iniciando upload para Hostinger..." -ForegroundColor Cyan
Write-Host ""

# Verificar se tem scp instalado
$scpPath = Get-Command scp -ErrorAction SilentlyContinue
if (-not $scpPath) {
    Write-Host "❌ SCP não encontrado. Instale OpenSSH ou use WinSCP/FileZilla." -ForegroundColor Red
    Write-Host ""
    Write-Host "Alternativa: Use o FileZilla ou WinSCP com SFTP:" -ForegroundColor Yellow
    Write-Host "  Host: $Host" -ForegroundColor White
    Write-Host "  Usuário: $User" -ForegroundColor White
    Write-Host "  Porta: $Port" -ForegroundColor White
    Write-Host "  Caminho remoto: $RemotePath" -ForegroundColor White
    exit 1
}

Write-Host "📋 Arquivos que serão enviados:" -ForegroundColor Yellow

$arquivos = @(
    ".next",
    "app",
    "components",
    "lib",
    "utils",
    "types",
    "package.json",
    "package-lock.json",
    "next.config.js",
    "tsconfig.json",
    "tailwind.config.js",
    "postcss.config.js",
    "middleware.ts",
    "next-env.d.ts"
)

foreach ($arquivo in $arquivos) {
    if (Test-Path $arquivo) {
        $tipo = if (Test-Path $arquivo -PathType Container) { "📁" } else { "📄" }
        Write-Host "  $tipo $arquivo" -ForegroundColor Green
    } else {
        Write-Host "  ⚠️  $arquivo (não encontrado, pulando)" -ForegroundColor Yellow
    }
}

Write-Host ""
$confirm = Read-Host "Deseja continuar com o upload? (S/N)"

if ($confirm -ne "S" -and $confirm -ne "s") {
    Write-Host "Upload cancelado." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "📤 Fazendo upload dos arquivos..." -ForegroundColor Cyan

# Construir comando SCP
$destino = "${User}@${Host}:${RemotePath}"

# Para cada arquivo/pasta
foreach ($arquivo in $arquivos) {
    if (Test-Path $arquivo) {
        Write-Host "  Enviando: $arquivo..." -ForegroundColor Yellow
        
        if (Test-Path $arquivo -PathType Container) {
            # É uma pasta, usar -r para recursivo
            $comando = "scp -r -P $Port `"$arquivo`" $destino/"
        } else {
            # É um arquivo
            $comando = "scp -P $Port `"$arquivo`" $destino/"
        }
        
        # Executar comando (usuário precisará digitar senha)
        Write-Host "  Executando: $comando" -ForegroundColor Gray
        Invoke-Expression $comando
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✅ $arquivo enviado com sucesso!" -ForegroundColor Green
        } else {
            Write-Host "  ❌ Erro ao enviar $arquivo" -ForegroundColor Red
        }
    }
}

Write-Host ""
Write-Host "✅ Upload concluído!" -ForegroundColor Green
Write-Host ""
Write-Host "📌 Próximos passos no servidor:" -ForegroundColor Cyan
Write-Host "1. SSH para o servidor" -ForegroundColor White
Write-Host "2. cd public_html/esign" -ForegroundColor White
Write-Host "3. Criar arquivo .env" -ForegroundColor White
Write-Host "4. npm install --production" -ForegroundColor White
Write-Host "5. Configurar PM2" -ForegroundColor White

