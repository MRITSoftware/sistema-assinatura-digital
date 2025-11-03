/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Otimizações para produção
  // output: 'standalone', // Temporariamente desabilitado para build mais rápido
  compress: true, // Ativa compressão gzip
  poweredByHeader: false, // Remove header X-Powered-By por segurança
  
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Permitir módulos nativos no servidor
      config.externals = [...(config.externals || []), 'better-sqlite3']
    } else {
      // Cliente - não precisa de better-sqlite3
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        'better-sqlite3': false,
      }
    }
    return config;
  },
}

module.exports = nextConfig
