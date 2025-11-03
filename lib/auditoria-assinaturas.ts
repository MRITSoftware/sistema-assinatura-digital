import CryptoJS from 'crypto-js'
import { getDB } from './db'

/**
 * Gera um hash único para uma assinatura baseado em:
 * - Conteúdo do PDF (hash do PDF original)
 * - Imagem da assinatura
 * - Dados do assinante (nome, CPF, email)
 * - Timestamp da assinatura
 * - ID do código de assinatura
 */
export function gerarHashAssinatura(
  pdfBase64: string,
  assinaturaImage: string,
  nome: string,
  cpf: string,
  email: string,
  codigoId: number,
  timestamp: string
): string {
  // Limpar CPF (remover formatação)
  const cpfLimpo = cpf.replace(/\D/g, '')
  
  // Criar string única combinando todos os dados
  const dadosCombinados = [
    pdfBase64.substring(0, 1000), // Primeiros 1000 caracteres do PDF (hash já está no PDF)
    assinaturaImage.substring(0, 500), // Primeiros 500 caracteres da assinatura
    nome.toLowerCase().trim(),
    cpfLimpo,
    email.toLowerCase().trim(),
    codigoId.toString(),
    timestamp
  ].join('|')
  
  // Gerar hash SHA-256
  const hash = CryptoJS.SHA256(dadosCombinados).toString(CryptoJS.enc.Hex)
  
  return hash
}

/**
 * Registra uma assinatura na tabela de auditoria
 */
export function registrarAuditoriaAssinatura(
  assinanteId: number,
  hashAssinatura: string,
  ipAddress?: string,
  userAgent?: string
): { success: boolean; message?: string } {
  const db = getDB()
  
  try {
    db.prepare(`
      UPDATE assinantes_codigo 
      SET hash_assinatura = ?, ip_address = ?, user_agent = ?
      WHERE id = ?
    `).run(hashAssinatura, ipAddress || null, userAgent || null, assinanteId)
    
    return { success: true }
  } catch (error: any) {
    console.error('Erro ao registrar auditoria:', error)
    return { success: false, message: error.message }
  }
}

/**
 * Verifica a autenticidade de uma assinatura pelo hash
 */
export function verificarAutenticidadeAssinatura(
  hashAssinatura: string
): {
  valida: boolean
  dados?: {
    assinanteId: number
    codigoId: number
    nome: string
    cpf: string
    email: string
    dataAssinatura: string
    local?: string
    ipAddress?: string
    userAgent?: string
    documentoNome: string
  }
  message?: string
} {
  const db = getDB()
  
  try {
    // Buscar assinatura pelo hash
    const assinatura = db.prepare(`
      SELECT 
        ac.id as assinante_id,
        ac.codigo_id,
        ac.nome,
        ac.cpf,
        ac.email,
        ac.data_assinatura,
        ac.local,
        ac.ip_address,
        ac.user_agent,
        ca.pdf_nome as documento_nome
      FROM assinantes_codigo ac
      INNER JOIN codigos_assinatura ca ON ac.codigo_id = ca.id
      WHERE ac.hash_assinatura = ? AND ac.assinado = 1
    `).get(hashAssinatura) as any
    
    if (!assinatura) {
      return {
        valida: false,
        message: 'Hash de assinatura não encontrado ou assinatura inválida'
      }
    }
    
    return {
      valida: true,
      dados: {
        assinanteId: assinatura.assinante_id,
        codigoId: assinatura.codigo_id,
        nome: assinatura.nome,
        cpf: assinatura.cpf,
        email: assinatura.email,
        dataAssinatura: assinatura.data_assinatura,
        local: assinatura.local || undefined,
        ipAddress: assinatura.ip_address || undefined,
        userAgent: assinatura.user_agent || undefined,
        documentoNome: assinatura.documento_nome
      }
    }
  } catch (error: any) {
    console.error('Erro ao verificar autenticidade:', error)
    return {
      valida: false,
      message: 'Erro ao verificar autenticidade da assinatura'
    }
  }
}

/**
 * Obtém informações completas de autenticidade de um documento assinado
 */
export function obterInformacoesAutenticidadeDocumento(
  codigoId: number
): {
  documento: {
    id: number
    nome: string
    criadoEm: string
    totalAssinantes: number
    assinaturasCompletas: number
  }
  assinantes: Array<{
    nome: string
    cpf: string
    email: string
    dataAssinatura: string
    local?: string
    hashAssinatura: string
    ipAddress?: string
    userAgent?: string
  }>
} | null {
  const db = getDB()
  
  try {
    // Buscar informações do código/documento
    const codigoInfo = db.prepare(`
      SELECT pdf_nome, created_at, total_assinantes, assinaturas_completas
      FROM codigos_assinatura
      WHERE id = ?
    `).get(codigoId) as any
    
    if (!codigoInfo) {
      return null
    }
    
    // Buscar todas as assinaturas do documento
    const assinantes = db.prepare(`
      SELECT 
        nome,
        cpf,
        email,
        data_assinatura,
        local,
        hash_assinatura,
        ip_address,
        user_agent
      FROM assinantes_codigo
      WHERE codigo_id = ? AND assinado = 1
      ORDER BY data_assinatura ASC
    `).all(codigoId) as any[]
    
    return {
      documento: {
        id: codigoId,
        nome: codigoInfo.pdf_nome,
        criadoEm: codigoInfo.created_at,
        totalAssinantes: codigoInfo.total_assinantes,
        assinaturasCompletas: codigoInfo.assinaturas_completas
      },
      assinantes: assinantes.map(a => ({
        nome: a.nome,
        cpf: a.cpf,
        email: a.email,
        dataAssinatura: a.data_assinatura,
        local: a.local || undefined,
        hashAssinatura: a.hash_assinatura,
        ipAddress: a.ip_address || undefined,
        userAgent: a.user_agent || undefined
      }))
    }
  } catch (error: any) {
    console.error('Erro ao obter informações de autenticidade:', error)
    return null
  }
}

