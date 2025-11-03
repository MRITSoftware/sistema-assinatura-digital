import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarSeAdmin } from '@/lib/auth'
import { getDB } from '@/lib/db'
import { obterInformacoesAutenticidadeDocumento } from '@/lib/auditoria-assinaturas'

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

    // Verificar se é admin
    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Apenas administradores.' },
        { status: 403 }
      )
    }

    const db = getDB()

    // Buscar todos os documentos (códigos de assinatura) com informações de assinantes
    const documentos = db.prepare(`
      SELECT 
        codigos_assinatura.id,
        codigos_assinatura.codigo,
        codigos_assinatura.pdf_nome,
        codigos_assinatura.total_assinantes,
        codigos_assinatura.assinaturas_completas,
        codigos_assinatura.created_at,
        codigos_assinatura.data_expiracao_documento,
        clientes.nome as criador_nome,
        clientes.email as criador_email,
        clientes.cpf as criador_cpf,
        CASE 
          WHEN codigos_assinatura.assinaturas_completas >= codigos_assinatura.total_assinantes THEN 'completo'
          WHEN codigos_assinatura.assinaturas_completas > 0 THEN 'parcial'
          ELSE 'pendente'
        END as status
      FROM codigos_assinatura
      INNER JOIN clientes ON codigos_assinatura.cliente_criador_id = clientes.id
      ORDER BY codigos_assinatura.created_at DESC
    `).all() as any[]

    // Buscar informações de autenticidade para cada documento
    const documentosComAutenticidade = documentos.map(doc => {
      const autenticidade = obterInformacoesAutenticidadeDocumento(doc.id)
      
      return {
        id: doc.id,
        codigo: doc.codigo,
        nomeDocumento: doc.pdf_nome,
        criador: {
          nome: doc.criador_nome,
          email: doc.criador_email,
          cpf: doc.criador_cpf
        },
        totalAssinantes: doc.total_assinantes,
        assinaturasCompletas: doc.assinaturas_completas,
        status: doc.status,
        criadoEm: doc.created_at,
        dataExpiracao: doc.data_expiracao_documento,
        autenticidade: autenticidade || null
      }
    })

    return NextResponse.json({
      success: true,
      documentos: documentosComAutenticidade
    })
  } catch (error) {
    console.error('Erro ao buscar documentos admin:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

