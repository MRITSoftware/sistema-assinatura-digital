import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

// Configuração do banco de dados
const dbPath = path.join(process.cwd(), 'database.sqlite')

// Criar diretório se não existir
const dbDir = path.dirname(dbPath)
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true })
}

// Inicializar banco de dados
let db: Database.Database | null = null

export function getDB(): Database.Database {
  if (!db) {
    db = new Database(dbPath)
    initializeDB(db)
  }
  return db
}

function initializeDB(database: Database.Database) {
  // Verificar se a tabela existe e se tem a coluna 'senha' (esquema antigo)
  try {
    const tableInfo = database.prepare("PRAGMA table_info(clientes)").all() as any[]
    const hasSenha = tableInfo.some(col => col.name === 'senha')
    
    if (hasSenha) {
      console.log('Detectado esquema antigo com coluna senha. Migrando banco...')
      
      // Recriar tabela sem senha
      database.exec(`
        CREATE TABLE IF NOT EXISTS clientes_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT,
          cpf TEXT NOT NULL UNIQUE,
          email TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `)
      
      // Copiar dados existentes (ignorando senha)
      try {
        database.exec(`
          INSERT INTO clientes_new (id, nome, cpf, email, created_at, updated_at)
          SELECT id, nome, cpf, email, created_at, updated_at FROM clientes
        `)
      } catch (e) {
        // Se der erro ao copiar, tabela vazia ou problema de dados
        console.log('Erro ao copiar dados:', e)
      }
      
      // Remover tabela antiga
      database.exec(`DROP TABLE IF EXISTS clientes`)
      
      // Renomear nova tabela
      database.exec(`ALTER TABLE clientes_new RENAME TO clientes`)
      
      console.log('Migração concluída com sucesso!')
      return // Sair da função se migrou
    }
  } catch (error: any) {
    // Tabela não existe - criar normalmente
    if (error.message && error.message.includes('no such table')) {
      // Tabela não existe, continuar para criar
    } else {
      console.log('Erro ao verificar tabela, recriando:', error.message)
      // Se houver outro erro, deletar e recriar
      try {
        database.exec(`DROP TABLE IF EXISTS clientes`)
      } catch (e) {
        // Ignorar erro se não existir
      }
    }
  }

  // Verificar e adicionar colunas necessárias
  try {
    const tableInfo = database.prepare("PRAGMA table_info(clientes)").all() as any[]
    const hasCreditos = tableInfo.some(col => col.name === 'creditos_assinatura')
    const hasAdmin = tableInfo.some(col => col.name === 'is_admin')
    const hasSenhaAdmin = tableInfo.some(col => col.name === 'senha_admin')
    
    if (!hasCreditos) {
      console.log('Adicionando colunas de créditos à tabela clientes...')
      database.exec(`
        ALTER TABLE clientes ADD COLUMN creditos_assinatura INTEGER DEFAULT 1
      `)
      database.exec(`
        ALTER TABLE clientes ADD COLUMN ilimitado BOOLEAN DEFAULT 0
      `)
      // Dar 1 crédito grátis inicial para todos os clientes existentes
      database.exec(`
        UPDATE clientes SET creditos_assinatura = 1 WHERE creditos_assinatura IS NULL
      `)
    }
    
    if (!hasAdmin) {
      console.log('Adicionando coluna is_admin à tabela clientes...')
      database.exec(`
        ALTER TABLE clientes ADD COLUMN is_admin BOOLEAN DEFAULT 0
      `)
    }
    
    if (!hasSenhaAdmin) {
      console.log('Adicionando coluna senha_admin à tabela clientes...')
      database.exec(`
        ALTER TABLE clientes ADD COLUMN senha_admin TEXT
      `)
    }
  } catch (error: any) {
    console.log('Erro ao adicionar colunas:', error.message)
  }

  // Criar tabela de clientes (se não existir ou foi deletada)
  database.exec(`
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT,
      cpf TEXT NOT NULL UNIQUE,
      email TEXT,
      creditos_assinatura INTEGER DEFAULT 1,
      ilimitado BOOLEAN DEFAULT 0,
      is_admin BOOLEAN DEFAULT 0,
      senha_admin TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)
  
  console.log('Tabela clientes verificada/criada')

  // Criar tabela de documentos
  database.exec(`
    CREATE TABLE IF NOT EXISTS documentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      nome_arquivo TEXT NOT NULL,
      caminho_arquivo TEXT NOT NULL,
      status TEXT DEFAULT 'pendente',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    )
  `)

  // Criar tabela de assinaturas
  database.exec(`
    CREATE TABLE IF NOT EXISTS assinaturas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      documento_id INTEGER NOT NULL,
      cliente_id INTEGER NOT NULL,
      assinatura_image TEXT NOT NULL,
      local TEXT,
      data_assinatura DATETIME,
      hash_documento TEXT,
      caminho_documento_assinado TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (documento_id) REFERENCES documentos(id),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    )
  `)

  // Criar tabela de códigos temporários de assinatura
  database.exec(`
    CREATE TABLE IF NOT EXISTS codigos_assinatura (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT NOT NULL UNIQUE,
      documento_id INTEGER NOT NULL,
      cliente_criador_id INTEGER NOT NULL,
      total_assinantes INTEGER NOT NULL,
      assinaturas_completas INTEGER DEFAULT 0,
      pdf_base64 TEXT NOT NULL,
      pdf_nome TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      data_expiracao_documento DATETIME,
      FOREIGN KEY (documento_id) REFERENCES documentos(id),
      FOREIGN KEY (cliente_criador_id) REFERENCES clientes(id)
    )
  `)

  // Adicionar coluna data_expiracao_documento se não existir (migração)
  try {
    const colunas = database.prepare("PRAGMA table_info(codigos_assinatura)").all() as any[]
    const temDataExpiracao = colunas.some(col => col.name === 'data_expiracao_documento')
    
    if (!temDataExpiracao) {
      console.log('Adicionando coluna data_expiracao_documento à tabela codigos_assinatura...')
      database.exec(`
        ALTER TABLE codigos_assinatura ADD COLUMN data_expiracao_documento DATETIME
      `)
    }
  } catch (error: any) {
    console.log('Erro ao verificar/adicionar coluna data_expiracao_documento:', error.message)
  }

  // Criar tabela de assinantes por código
  database.exec(`
    CREATE TABLE IF NOT EXISTS assinantes_codigo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo_id INTEGER NOT NULL,
      cliente_id INTEGER,
      nome TEXT,
      cpf TEXT,
      email TEXT,
      assinado BOOLEAN DEFAULT 0,
      assinatura_image TEXT,
      data_assinatura DATETIME,
      local TEXT,
      hash_assinatura TEXT,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (codigo_id) REFERENCES codigos_assinatura(id),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    )
  `)
  
  // Criar índice único para hash_assinatura (suporta NULL)
  try {
    database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_hash_assinatura ON assinantes_codigo(hash_assinatura) WHERE hash_assinatura IS NOT NULL`)
  } catch (idxError: any) {
    // Se falhar (SQLite < 3.8.0), tentar sem WHERE
    try {
      database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_hash_assinatura ON assinantes_codigo(hash_assinatura)`)
    } catch (e) {
      // Ignorar se já existir ou se falhar
      console.log('Erro ao criar índice único de hash:', (e as any).message)
    }
  }

  // Adicionar colunas de auditoria se não existirem (migração)
  try {
    const tableInfo = database.prepare("PRAGMA table_info(assinantes_codigo)").all() as any[]
    const hasHash = tableInfo.some(col => col.name === 'hash_assinatura')
    const hasIp = tableInfo.some(col => col.name === 'ip_address')
    const hasUserAgent = tableInfo.some(col => col.name === 'user_agent')
    
    // SQLite não permite adicionar coluna UNIQUE diretamente, então adicionamos sem UNIQUE
    // e criamos um índice único separadamente
    if (!hasHash) {
      database.exec(`ALTER TABLE assinantes_codigo ADD COLUMN hash_assinatura TEXT`)
      // Criar índice único separadamente
      try {
        database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_hash_assinatura ON assinantes_codigo(hash_assinatura) WHERE hash_assinatura IS NOT NULL`)
      } catch (idxError: any) {
        // Se falhar, tentar sem WHERE (SQLite mais antigo)
        try {
          database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_hash_assinatura ON assinantes_codigo(hash_assinatura)`)
        } catch (e) {
          // Ignorar se já existir
        }
      }
    }
    if (!hasIp) {
      database.exec(`ALTER TABLE assinantes_codigo ADD COLUMN ip_address TEXT`)
    }
    if (!hasUserAgent) {
      database.exec(`ALTER TABLE assinantes_codigo ADD COLUMN user_agent TEXT`)
    }
  } catch (error: any) {
    // Colunas já existem ou erro na migração
    console.log('Migração de auditoria:', error.message)
  }

  // Criar tabela de pagamentos
  database.exec(`
    CREATE TABLE IF NOT EXISTS pagamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      payment_id TEXT UNIQUE,
      status TEXT NOT NULL,
      valor REAL NOT NULL,
      qr_code TEXT,
      qr_code_base64 TEXT,
      ticket_url TEXT,
      preference_id TEXT,
      credits_to_add INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    )
  `)

  // Verificar se já foi executada a limpeza inicial (só fazer uma vez)
  try {
    // Verificar se existe uma flag indicando que a limpeza já foi feita
    const limpezaFeita = database.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='config'
    `).get() as any

    if (!limpezaFeita) {
      // Criar tabela de configuração
      database.exec(`
        CREATE TABLE IF NOT EXISTS config (
          chave TEXT PRIMARY KEY,
          valor TEXT,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `)
    }

    const limpezaExecutada = database.prepare('SELECT valor FROM config WHERE chave = ?').get('limpeza_inicial_feita') as any

    if (!limpezaExecutada) {
      console.log('Executando limpeza inicial de usuários e configurando admin...')
      
      // Buscar admin existente antes de limpar
      const adminExistente = database.prepare('SELECT id FROM clientes WHERE cpf = ?').get('44966991846') as any
      
      // Deletar todos os clientes exceto o admin
      if (adminExistente) {
        database.prepare('DELETE FROM clientes WHERE id != ?').run(adminExistente.id)
        console.log('Usuários deletados, mantendo admin existente')
      } else {
        // Deletar todos os clientes
        database.prepare('DELETE FROM clientes').run()
        console.log('Todos os usuários deletados')
      }
      
      // Criar ou atualizar admin
      const adminAtual = database.prepare('SELECT * FROM clientes WHERE cpf = ?').get('44966991846') as any
      
      if (!adminAtual) {
        // Criar admin
        database.prepare(`
          INSERT INTO clientes (cpf, nome, email, is_admin, ilimitado, creditos_assinatura)
          VALUES (?, 'Administrador', 'admin@mrit.com.br', 1, 1, 0)
        `).run('44966991846')
        console.log('Admin criado com CPF: 44966991846')
      } else {
        // Garantir que é admin e tem ilimitado
        database.prepare(`
          UPDATE clientes 
          SET is_admin = 1, ilimitado = 1, nome = COALESCE(nome, 'Administrador')
          WHERE cpf = ?
        `).run('44966991846')
        console.log('Admin atualizado')
      }

      // Marcar que a limpeza já foi executada
      database.prepare(`
        INSERT OR REPLACE INTO config (chave, valor)
        VALUES ('limpeza_inicial_feita', '1')
      `).run()
      
      console.log('Limpeza inicial executada e flag criada')
    } else {
      // Garantir apenas que o admin existe e está configurado corretamente
      const adminAtual = database.prepare('SELECT * FROM clientes WHERE cpf = ?').get('44966991846') as any
      
      if (!adminAtual) {
        // Se não tem admin, criar
        database.prepare(`
          INSERT INTO clientes (cpf, nome, email, is_admin, ilimitado, creditos_assinatura)
          VALUES (?, 'Administrador', 'admin@mrit.com.br', 1, 1, 0)
        `).run('44966991846')
        console.log('Admin criado (não existia)')
      } else {
        // Garantir que é admin e tem ilimitado
        database.prepare(`
          UPDATE clientes 
          SET is_admin = 1, ilimitado = 1, nome = COALESCE(nome, 'Administrador')
          WHERE cpf = ?
        `).run('44966991846')
      }
    }
  } catch (error: any) {
    console.log('Erro ao configurar admin:', error.message)
  }

  console.log('Banco de dados inicializado com sucesso!')
}

// Tipos TypeScript
export interface Cliente {
  id: number
  nome?: string
  cpf: string
  email?: string
  creditos_assinatura: number
  ilimitado: boolean
  is_admin: boolean
  senha_admin?: string | null
  created_at: string
  updated_at: string
}

export interface Documento {
  id: number
  cliente_id: number
  nome_arquivo: string
  caminho_arquivo: string
  status: string
  created_at: string
}

export interface Assinatura {
  id: number
  documento_id: number
  cliente_id: number
  assinatura_image: string
  local?: string
  data_assinatura?: string
  hash_documento?: string
  caminho_documento_assinado?: string
  created_at: string
}
