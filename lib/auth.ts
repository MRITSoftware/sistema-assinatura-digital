import { getDB } from './db'
import { gerarToken } from './jwt'

export function criarOuAtualizarCliente(
  cpf: string,
  nome?: string,
  email?: string
): { success: boolean; message: string; clienteId?: number; isNew?: boolean } {
  const db = getDB()

  try {
    // Verificar se CPF já existe
    const clienteExistente = db.prepare(
      'SELECT id, nome, email FROM clientes WHERE cpf = ?'
    ).get(cpf) as any

    if (clienteExistente) {
      // Cliente existe - atualizar nome e email se fornecidos
      if (nome || email) {
        db.prepare(
          'UPDATE clientes SET nome = COALESCE(?, nome), email = COALESCE(?, email), updated_at = CURRENT_TIMESTAMP WHERE cpf = ?'
        ).run(nome || null, email || null, cpf)
      }
      
      return {
        success: true,
        message: 'Login realizado com sucesso!',
        clienteId: clienteExistente.id,
        isNew: false
      }
    } else {
      // Primeiro acesso - criar cliente
      if (!nome || !email) {
        return { success: false, message: 'Primeiro acesso: nome e email são obrigatórios' }
      }

      // Inserir novo cliente com 1 crédito grátis inicial
      const result = db.prepare(
        'INSERT INTO clientes (nome, cpf, email, creditos_assinatura) VALUES (?, ?, ?, 1)'
      ).run(nome, cpf, email)

      return {
        success: true,
        message: 'Cadastro realizado com sucesso!',
        clienteId: result.lastInsertRowid as number,
        isNew: true
      }
    }
  } catch (error) {
    console.error('Erro ao criar/atualizar cliente:', error)
    return { success: false, message: 'Erro ao processar solicitação' }
  }
}

export function loginClientePorCPF(
  cpf: string
): { success: boolean; message: string; token?: string; cliente?: any; precisaCadastro?: boolean } {
  const db = getDB()

  try {
    // Buscar cliente por CPF
    const cliente = db.prepare(
      'SELECT id, nome, cpf, email, created_at FROM clientes WHERE cpf = ?'
    ).get(cpf) as any

    if (!cliente) {
      // Cliente não encontrado - precisa de cadastro
      return {
        success: false,
        message: 'Primeiro acesso: informe nome e email',
        precisaCadastro: true
      }
    }

    // Gerar token JWT
    const token = gerarToken(cliente.id, cliente.cpf)

    // Formatar CPF para exibição
    const cpfLimpo = cliente.cpf.replace(/\D/g, '')
    cliente.cpf = cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')

    return {
      success: true,
      message: 'Login realizado com sucesso!',
      token,
      cliente
    }
  } catch (error) {
    console.error('Erro ao fazer login:', error)
    return { success: false, message: 'Erro ao fazer login' }
  }
}

export function verificarToken(token: string): { valid: boolean; clienteId?: number; cpf?: string } {
  // Re-export para compatibilidade
  const { verificarTokenSemBanco } = require('./jwt')
  return verificarTokenSemBanco(token)
}

export function obterClientePorId(id: number) {
  const db = getDB()
  const cliente = db.prepare(`
    SELECT id, nome, cpf, email, creditos_assinatura, ilimitado, is_admin, created_at 
    FROM clientes 
    WHERE id = ?
  `).get(id) as any
  
  if (cliente) {
    // Formatar CPF
    const cpfLimpo = cliente.cpf.replace(/\D/g, '')
    cliente.cpf = cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    return cliente
  }
  return null
}

/**
 * Autentica admin com CPF e senha
 */
export function loginAdmin(cpf: string, senha: string): {
  success: boolean
  message: string
  token?: string
  precisaDefinirSenha?: boolean
  admin?: any
} {
  const db = getDB()
  
  try {
    const cpfLimpo = cpf.replace(/\D/g, '')
    
    if (cpfLimpo !== '44966991846') {
      return { success: false, message: 'CPF de administrador inválido' }
    }

    const admin = db.prepare(`
      SELECT id, nome, cpf, email, senha_admin, is_admin 
      FROM clientes 
      WHERE cpf = ? AND is_admin = 1
    `).get(cpfLimpo) as any

    if (!admin) {
      return { success: false, message: 'Administrador não encontrado' }
    }

    // Se não tem senha definida, precisa definir no primeiro login
    if (!admin.senha_admin || admin.senha_admin === '') {
      return {
        success: false,
        message: 'Defina uma senha para o administrador',
        precisaDefinirSenha: true,
        admin: { id: admin.id, cpf: admin.cpf }
      }
    }

    // Verificar senha (usando bcryptjs)
    const bcrypt = require('bcryptjs')
    const senhaValida = bcrypt.compareSync(senha, admin.senha_admin)

    if (!senhaValida) {
      return { success: false, message: 'Senha incorreta' }
    }

    // Gerar token JWT
    const token = gerarToken(admin.id, admin.cpf)

    return {
      success: true,
      message: 'Login realizado com sucesso!',
      token,
      admin: {
        id: admin.id,
        nome: admin.nome,
        cpf: admin.cpf,
        email: admin.email
      }
    }
  } catch (error) {
    console.error('Erro ao fazer login de admin:', error)
    return { success: false, message: 'Erro ao fazer login' }
  }
}

/**
 * Define senha do admin (primeiro login)
 */
export function definirSenhaAdmin(adminId: number, senha: string): {
  success: boolean
  message: string
  token?: string
} {
  const db = getDB()
  
  try {
    // Verificar se é admin
    const admin = db.prepare('SELECT id, is_admin FROM clientes WHERE id = ? AND is_admin = 1').get(adminId) as any
    
    if (!admin) {
      return { success: false, message: 'Administrador não encontrado' }
    }

    // Hash da senha
    const bcrypt = require('bcryptjs')
    const senhaHash = bcrypt.hashSync(senha, 10)

    // Salvar senha
    db.prepare('UPDATE clientes SET senha_admin = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(senhaHash, adminId)

    // Gerar token JWT
    const token = gerarToken(adminId, '44966991846')

    return {
      success: true,
      message: 'Senha definida com sucesso!',
      token
    }
  } catch (error) {
    console.error('Erro ao definir senha do admin:', error)
    return { success: false, message: 'Erro ao definir senha' }
  }
}

/**
 * Verifica se um cliente é admin
 */
export function verificarSeAdmin(clienteId: number): boolean {
  const db = getDB()
  
  try {
    const cliente = db.prepare('SELECT is_admin FROM clientes WHERE id = ?').get(clienteId) as any
    return cliente?.is_admin === 1 || cliente?.is_admin === true
  } catch (error) {
    return false
  }
}

/**
 * Obtém todos os clientes (para admin)
 */
export function obterTodosClientes(): any[] {
  const db = getDB()
  
  try {
    const clientes = db.prepare(`
      SELECT id, nome, cpf, email, creditos_assinatura, ilimitado, is_admin, created_at, updated_at
      FROM clientes
      ORDER BY created_at DESC
    `).all() as any[]
    
    // Formatar CPF
    return clientes.map(cliente => {
      const cpfLimpo = cliente.cpf.replace(/\D/g, '')
      cliente.cpf = cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
      return cliente
    })
  } catch (error) {
    console.error('Erro ao obter todos os clientes:', error)
    return []
  }
}
