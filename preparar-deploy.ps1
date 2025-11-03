# Script para Preparar Arquivos para Deploy na Hostinger
# Gera lista de arquivos e cria .env.example

Write-Host "📋 Preparando arquivos para deploy na Hostinger..." -ForegroundColor Cyan
Write-Host ""

# Criar lista de arquivos para enviar
Write-Host "📝 Gerando lista de arquivos para deploy..." -ForegroundColor Yellow

$deployFiles = @"
# Arquivos e pastas para enviar via FTP/SSH para Hostinger
# Execute este comando para criar um arquivo com a lista:
# Get-ChildItem -Recurse -Include (Get-Content deploy-files-pattern.txt) | Select-Object FullName

# Pastas principais
.next/
app/
components/
lib/
utils/

# Arquivos de configuração
middleware.ts
next.config.js
package.json
package-lock.json
tsconfig.json
tailwind.config.js
postcss.config.js
next-env.d.ts

# Não enviar:
# - node_modules/ (instale no servidor)
# - .env ou .env.local (crie no servidor)
# - database.sqlite (será criado no servidor)
# - .git/ (se houver)
"@

$deployFiles | Out-File -FilePath "deploy-files.txt" -Encoding UTF8
Write-Host "✅ Lista de arquivos criada em deploy-files.txt" -ForegroundColor Green

# Criar arquivo .env.example
Write-Host "📝 Criando .env.example..." -ForegroundColor Yellow

$envExample = @"
# Node.js Environment
NODE_ENV=production

# Base URL do site
NEXT_PUBLIC_BASE_URL=https://esign.mrit.com.br

# Configurações de Email (Titan Email)
SMTP_HOST=smtp.titan.email
SMTP_PORT=465
SMTP_USER=disparador@mrit.com.br
SMTP_PASS=sua_senha_aqui

# Mercado Pago
MERCADOPAGO_ACCESS_TOKEN=seu_token_aqui
MERCADOPAGO_PUBLIC_KEY=sua_public_key_aqui

# JWT Secret (gerar uma string aleatória forte)
JWT_SECRET=sua_chave_secreta_aqui_muito_forte_e_aleatoria

# Database (MySQL na Hostinger)
DB_HOST=localhost
DB_PORT=3306
DB_USER=seu_usuario
DB_PASS=sua_senha
DB_NAME=nome_do_banco
"@

$envExample | Out-File -FilePath ".env.example" -Encoding UTF8
Write-Host "✅ .env.example criado" -ForegroundColor Green

Write-Host ""
Write-Host "✅ Preparação concluída!" -ForegroundColor Green
Write-Host ""
Write-Host "📌 Arquivos criados:" -ForegroundColor Cyan
Write-Host "  - deploy-files.txt (lista de arquivos para enviar)" -ForegroundColor White
Write-Host "  - .env.example (exemplo de variáveis de ambiente)" -ForegroundColor White
Write-Host ""

