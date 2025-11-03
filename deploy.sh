#!/bin/bash

# Script de Deploy para Hostinger
# Execute este script localmente para preparar os arquivos para deploy

echo "🚀 Preparando projeto para deploy na Hostinger..."

# Cores para output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Criar build
echo -e "${YELLOW}📦 Criando build de produção...${NC}"
npm run build

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Erro ao criar build!${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Build criado com sucesso!${NC}"

# Criar lista de arquivos para enviar
echo -e "${YELLOW}📋 Gerando lista de arquivos...${NC}"

cat > deploy-files.txt << EOF
# Arquivos e pastas para enviar via FTP/SSH
.next/
app/
components/
lib/
utils/
middleware.ts
next.config.js
package.json
package-lock.json
tsconfig.json
tailwind.config.js
postcss.config.js
next-env.d.ts
EOF

echo -e "${GREEN}✅ Lista de arquivos criada em deploy-files.txt${NC}"

# Criar arquivo .env.example
echo -e "${YELLOW}📝 Criando .env.example...${NC}"

cat > .env.example << 'EOF'
# Node.js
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
EOF

echo -e "${GREEN}✅ .env.example criado${NC}"

echo -e "${GREEN}✨ Pronto para deploy!${NC}"
echo ""
echo "📌 Próximos passos:"
echo "1. Envie os arquivos listados em deploy-files.txt para o servidor"
echo "2. Crie o arquivo .env no servidor baseado em .env.example"
echo "3. Execute no servidor: npm install --production"
echo "4. Execute no servidor: npm run production (ou configure PM2)"
echo "5. Configure Nginx como proxy reverso para porta 3002"
echo ""
echo "📖 Veja o guia completo em DEPLOY_HOSTINGER.md"

