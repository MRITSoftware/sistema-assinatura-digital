import { NextRequest, NextResponse } from 'next/server'
import { verificarAutenticidadeAssinatura, obterInformacoesAutenticidadeDocumento } from '@/lib/auditoria-assinaturas'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { hashAssinatura, codigoId } = body

    // Se forneceu hash, verificar pela hash
    if (hashAssinatura) {
      const verificacao = verificarAutenticidadeAssinatura(hashAssinatura)
      
      if (!verificacao.valida || !verificacao.dados) {
        return NextResponse.json({
          success: false,
          valida: false,
          message: verificacao.message || 'Hash de assinatura inválido'
        })
      }

      return NextResponse.json({
        success: true,
        valida: true,
        dados: verificacao.dados,
        message: 'Assinatura verificada com sucesso'
      })
    }

    // Se forneceu codigoId, retornar todas as informações do documento
    if (codigoId) {
      const informacoes = obterInformacoesAutenticidadeDocumento(codigoId)
      
      if (!informacoes) {
        return NextResponse.json({
          success: false,
          message: 'Documento não encontrado'
        }, { status: 404 })
      }

      return NextResponse.json({
        success: true,
        informacoes
      })
    }

    return NextResponse.json({
      success: false,
      message: 'Forneça hashAssinatura ou codigoId'
    }, { status: 400 })

  } catch (error) {
    console.error('Erro ao verificar autenticidade:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

