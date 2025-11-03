import { NextRequest, NextResponse } from 'next/server'
import { validarCodigoAssinatura, obterAssinantesCodigo } from '@/lib/codigos'
import { gerarPDFComAssinaturas } from '@/lib/pdf-com-assinaturas'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { codigo } = body

    if (!codigo) {
      return NextResponse.json(
        { success: false, message: 'Código não fornecido' },
        { status: 400 }
      )
    }

    const resultado = validarCodigoAssinatura(codigo)

    if (!resultado.valid || !resultado.codigoInfo) {
      return NextResponse.json(
        { success: false, message: resultado.message || 'Código inválido' },
        { status: 400 }
      )
    }

    // Buscar assinantes
    const assinantes = obterAssinantesCodigo(resultado.codigoInfo.id)

    // Gerar PDF com todas as assinaturas já aplicadas
    let pdfComAssinaturas = resultado.codigoInfo.pdf_base64
    try {
      pdfComAssinaturas = await gerarPDFComAssinaturas(
        resultado.codigoInfo.id,
        resultado.codigoInfo.pdf_base64
      )
    } catch (error) {
      console.error('Erro ao gerar PDF com assinaturas, usando PDF original:', error)
      // Continuar com PDF original em caso de erro
    }

    return NextResponse.json({
      success: true,
      codigoInfo: {
        ...resultado.codigoInfo,
        pdf_base64: pdfComAssinaturas // Retornar PDF atualizado com assinaturas
      },
      assinantes
    })
  } catch (error) {
    console.error('Erro ao validar código:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

