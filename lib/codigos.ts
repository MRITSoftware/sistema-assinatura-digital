import { getDB } from './db'

export interface CodigoAssinatura {
  id: number
  codigo: string
  documento_id: number
  cliente_criador_id: number
  total_assinantes: number
  assinaturas_completas: number
  pdf_base64: string
  pdf_nome: string
  created_at: string
  expires_at: string
}

export interface AssinanteCodigo {
  id: number
  codigo_id: number
  cliente_id?: number
  nome?: string
  cpf?: string
  email?: string
  assinado: boolean
  assinatura_image?: string
  data_assinatura?: string
  local?: string
  created_at: string
}

/**
 * Gera um código temporário único para assinatura
 */
function gerarCodigo(): string {
  const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let codigo = ''
  for (let i = 0; i < 8; i++) {
    codigo += caracteres.charAt(Math.floor(Math.random() * caracteres.length))
  }
  return codigo
}

/**
 * Cria um novo código temporário de assinatura
 */
export function criarCodigoAssinatura(
  documentoId: number,
  clienteCriadorId: number,
  totalAssinantes: number,
  pdfBase64: string,
  pdfNome: string,
  primeiraAssinatura?: {
    assinaturaImage: string
    nome?: string
    local?: string
    dataAssinatura?: string
  }
): { success: boolean; codigo?: string; codigoId?: number; message?: string } {
  const db = getDB()

  try {
    let codigo: string
    let tentativas = 0
    const maxTentativas = 10

    // Garantir que o código seja único
    let existe
    do {
      codigo = gerarCodigo()
      existe = db.prepare('SELECT id FROM codigos_assinatura WHERE codigo = ?').get(codigo)
      tentativas++
      if (tentativas >= maxTentativas) {
        return { success: false, message: 'Erro ao gerar código único' }
      }
    } while (existe)

    // Calcular data de expiração (24 horas a partir de agora)
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24)

    // Inserir código no banco
    const result = db.prepare(`
      INSERT INTO codigos_assinatura 
      (codigo, documento_id, cliente_criador_id, total_assinantes, pdf_base64, pdf_nome, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      codigo,
      documentoId,
      clienteCriadorId,
      totalAssinantes,
      pdfBase64,
      pdfNome,
      expiresAt.toISOString()
    )

    // Criar registros para cada assinante
    const codigoId = result.lastInsertRowid as number
    
    // Se há primeira assinatura, buscar cliente do criador
    let clienteInfo: any = null
    if (primeiraAssinatura) {
      clienteInfo = db.prepare('SELECT nome, cpf, email FROM clientes WHERE id = ?').get(clienteCriadorId) as any
    }

    for (let i = 0; i < totalAssinantes; i++) {
      const assinanteResult = db.prepare(`
        INSERT INTO assinantes_codigo (codigo_id, cliente_id)
        VALUES (?, ?)
      `).run(codigoId, i === 0 && primeiraAssinatura ? clienteCriadorId : null)
      
      // Se é o primeiro assinante e há primeira assinatura, já marcar como assinado
      if (i === 0 && primeiraAssinatura && clienteInfo) {
        // Quando há primeira assinatura, já usar o nome fornecido ou o nome do cliente
        const nomeAssinante = primeiraAssinatura.nome || clienteInfo.nome || null
        
        // Usar data/hora atual do sistema no momento da assinatura
        const dataAssinaturaAtual = new Date().toISOString()
        
        // Gerar hash de autenticidade para a primeira assinatura
        const { gerarHashAssinatura } = require('./auditoria-assinaturas')
        const hashAssinatura = gerarHashAssinatura(
          pdfBase64,
          primeiraAssinatura.assinaturaImage,
          nomeAssinante || clienteInfo.nome || 'Assinante',
          clienteInfo.cpf || '',
          clienteInfo.email || '',
          codigoId,
          dataAssinaturaAtual
        )
        
        db.prepare(`
          UPDATE assinantes_codigo 
          SET nome = ?, cpf = ?, email = ?, assinatura_image = ?, 
              assinado = 1, local = ?, data_assinatura = ?, hash_assinatura = ?
          WHERE id = ?
        `).run(
          nomeAssinante,
          clienteInfo.cpf || null,
          clienteInfo.email || null,
          primeiraAssinatura.assinaturaImage,
          primeiraAssinatura.local || null,
          dataAssinaturaAtual,
          hashAssinatura,
          assinanteResult.lastInsertRowid
        )
        
        // Atualizar contador de assinaturas completas
        db.prepare(`
          UPDATE codigos_assinatura 
          SET assinaturas_completas = 1 
          WHERE id = ?
        `).run(codigoId)
      }
    }

    return { success: true, codigo, codigoId }
  } catch (error) {
    console.error('Erro ao criar código de assinatura:', error)
    return { success: false, message: 'Erro ao criar código' }
  }
}

/**
 * Valida e busca um código de assinatura
 */
export function validarCodigoAssinatura(codigo: string): {
  valid: boolean
  codigoInfo?: CodigoAssinatura
  message?: string
} {
  const db = getDB()

  try {
    const codigoInfo = db.prepare(`
      SELECT * FROM codigos_assinatura 
      WHERE codigo = ?
    `).get(codigo) as CodigoAssinatura | undefined

    if (!codigoInfo) {
      return { valid: false, message: 'Código inválido' }
    }

    // Verificar se expirou
    const expiresAt = new Date(codigoInfo.expires_at)
    const now = new Date()

    if (now > expiresAt) {
      return { valid: false, message: 'Código expirado. Válido por 24 horas.' }
    }

    return { valid: true, codigoInfo }
  } catch (error) {
    console.error('Erro ao validar código:', error)
    return { valid: false, message: 'Erro ao validar código' }
  }
}

/**
 * Busca assinantes de um código
 */
export function obterAssinantesCodigo(codigoId: number): AssinanteCodigo[] {
  const db = getDB()
  return db.prepare(`
    SELECT * FROM assinantes_codigo 
    WHERE codigo_id = ?
    ORDER BY id
  `).all(codigoId) as AssinanteCodigo[]
}

/**
 * Adiciona assinatura de um assinante
 */
export function adicionarAssinaturaAssinante(
  assinanteId: number,
  nome: string,
  cpf: string,
  email: string,
  assinaturaImage: string,
  local?: string,
  dataAssinatura?: string,
  hashAssinatura?: string,
  ipAddress?: string,
  userAgent?: string
): { success: boolean; message?: string; hashAssinatura?: string } {
  const db = getDB()

  try {
    // Usar data/hora atual do sistema no momento da assinatura
    const dataAssinaturaAtual = new Date().toISOString()
    
    // Se não foi fornecido hash, gerar um básico aqui (será sobrescrito depois com hash completo)
    const hashFinal = hashAssinatura || `temp-${assinanteId}-${Date.now()}`
    
    db.prepare(`
      UPDATE assinantes_codigo 
      SET nome = ?, cpf = ?, email = ?, assinatura_image = ?, 
          assinado = 1, local = ?, data_assinatura = ?, 
          hash_assinatura = ?, ip_address = ?, user_agent = ?
      WHERE id = ?
    `).run(
      nome,
      cpf,
      email,
      assinaturaImage,
      local || null,
      dataAssinaturaAtual,
      hashFinal,
      ipAddress || null,
      userAgent || null,
      assinanteId
    )

      // Atualizar contador de assinaturas completas
      const assinante = db.prepare('SELECT codigo_id FROM assinantes_codigo WHERE id = ?').get(assinanteId) as any
      if (assinante) {
        const totalAssinado = db.prepare(`
          SELECT COUNT(*) as total FROM assinantes_codigo 
          WHERE codigo_id = ? AND assinado = 1
        `).get(assinante.codigo_id) as any

        db.prepare(`
          UPDATE codigos_assinatura 
          SET assinaturas_completas = ? 
          WHERE id = ?
        `).run(totalAssinado.total, assinante.codigo_id)

        // Se todas as assinaturas foram completadas, definir data de expiração
        const codigoInfo = db.prepare(`
          SELECT total_assinantes, assinaturas_completas 
          FROM codigos_assinatura 
          WHERE id = ?
        `).get(assinante.codigo_id) as any

        if (codigoInfo && codigoInfo.assinaturas_completas >= codigoInfo.total_assinantes) {
          // Definir data de expiração (30 dias a partir de agora)
          const { definirDataExpiracaoDocumento } = require('./limpeza-documentos')
          definirDataExpiracaoDocumento(assinante.codigo_id)
        }
      }

    return { success: true, hashAssinatura: hashFinal }
  } catch (error) {
    console.error('Erro ao adicionar assinatura:', error)
    return { success: false, message: 'Erro ao adicionar assinatura' }
  }
}

/**
 * Busca próximo assinante disponível para um código
 */
export function obterProximoAssinanteDisponivel(codigoId: number): AssinanteCodigo | null {
  const db = getDB()
  const assinante = db.prepare(`
    SELECT * FROM assinantes_codigo 
    WHERE codigo_id = ? AND assinado = 0
    ORDER BY id
    LIMIT 1
  `).get(codigoId) as AssinanteCodigo | undefined

  return assinante || null
}

