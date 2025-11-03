import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { getDB } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Não autenticado' },
        { status: 401 }
      )
    }

    const tokenValido = verificarTokenSemBanco(token)
    if (!tokenValido.valid || !tokenValido.clienteId) {
      return NextResponse.json(
        { success: false, message: 'Token inválido' },
        { status: 401 }
      )
    }

    const db = getDB()

    // Buscar documentos criados pelo cliente que já foram assinados
    // Incluir códigos de assinatura onde o cliente é o criador
    // Excluir documentos expirados apenas se estiverem completos
    const agora = new Date().toISOString()
    const documentosAssinados = db.prepare(`
      SELECT 
        codigos_assinatura.id as codigo_id,
        codigos_assinatura.pdf_nome as nome_arquivo,
        codigos_assinatura.pdf_base64,
        codigos_assinatura.total_assinantes,
        codigos_assinatura.assinaturas_completas,
        codigos_assinatura.created_at as criado_em,
        codigos_assinatura.data_expiracao_documento,
        GROUP_CONCAT(assinantes_codigo.hash_assinatura, '|') as hashes_assinaturas,
        CASE 
          WHEN codigos_assinatura.assinaturas_completas >= codigos_assinatura.total_assinantes THEN 'completo'
          WHEN codigos_assinatura.assinaturas_completas > 0 THEN 'parcial'
          ELSE 'pendente'
        END as status
      FROM codigos_assinatura
      LEFT JOIN assinantes_codigo ON codigos_assinatura.id = assinantes_codigo.codigo_id AND assinantes_codigo.assinado = 1
      WHERE codigos_assinatura.cliente_criador_id = ?
      AND (
        -- Incluir documentos pendentes ou parciais (ainda não expiraram)
        codigos_assinatura.assinaturas_completas < codigos_assinatura.total_assinantes
        OR 
        -- Incluir documentos completos apenas se não expiraram
        (
          codigos_assinatura.assinaturas_completas >= codigos_assinatura.total_assinantes
          AND (
            codigos_assinatura.data_expiracao_documento IS NULL 
            OR datetime(codigos_assinatura.data_expiracao_documento) > datetime(?)
          )
        )
      )
      GROUP BY codigos_assinatura.id
      ORDER BY codigos_assinatura.created_at DESC
    `).all(tokenValido.clienteId, agora) as any[]

    // Formatar dados para retorno
    const documentos = documentosAssinados.map(doc => {
      const agora = new Date()
      let diasRestantes: number | null = null
      let expirado = false
      
      // Separar hashes de assinaturas (pode ser null se não houver assinaturas ainda)
      const hashes = doc.hashes_assinaturas 
        ? doc.hashes_assinaturas.split('|').filter((h: string) => h && h.trim() && h !== 'null')
        : []
      
      // Verificar se o documento está completo (tem pelo menos 1 assinatura completa)
      const concluido = doc.status === 'completo'
      
      if (doc.data_expiracao_documento && concluido) {
        const dataExpiracao = new Date(doc.data_expiracao_documento)
        const diffTime = dataExpiracao.getTime() - agora.getTime()
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        
        if (diffDays <= 0) {
          expirado = true
          diasRestantes = 0
        } else {
          diasRestantes = diffDays
        }
      }
      
      return {
        id: doc.codigo_id,
        nomeArquivo: doc.nome_arquivo,
        totalAssinantes: doc.total_assinantes,
        assinaturasCompletas: doc.assinaturas_completas || 0,
        status: doc.status,
        criadoEm: doc.criado_em,
        concluido,
        dataExpiracao: doc.data_expiracao_documento,
        diasRestantes,
        expirado,
        hashesAssinaturas: hashes // Array de hashes únicos de todas as assinaturas
      }
    })

    return NextResponse.json({
      success: true,
      documentos
    })
  } catch (error) {
    console.error('Erro ao buscar documentos assinados:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

