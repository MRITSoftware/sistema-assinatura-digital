import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarSeAdmin } from '@/lib/auth'
import { gerarCertificadoAutenticidade } from '@/lib/certificado-autenticidade'
import { getDB } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const codigoId = parseInt(params.id)
    if (isNaN(codigoId)) {
      return NextResponse.json(
        { success: false, message: 'ID inválido' },
        { status: 400 }
      )
    }

    // Verificar se o usuário é admin ou criador do documento
    const db = getDB()
    const codigoInfo = db.prepare(`
      SELECT cliente_criador_id 
      FROM codigos_assinatura 
      WHERE id = ?
    `).get(codigoId) as any

    if (!codigoInfo) {
      return NextResponse.json(
        { success: false, message: 'Documento não encontrado' },
        { status: 404 }
      )
    }

    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    const isCriador = codigoInfo.cliente_criador_id === tokenValido.clienteId

    if (!isAdmin && !isCriador) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Você não tem permissão para acessar este documento.' },
        { status: 403 }
      )
    }

    // Gerar certificado de autenticidade
    const certificadoBytes = await gerarCertificadoAutenticidade(codigoId)

    // Converter para Uint8Array limpo (cria uma cópia nova para evitar problemas de tipo)
    const pdfData = new Uint8Array(certificadoBytes)

    // Retornar PDF como resposta
    return new NextResponse(pdfData, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="certificado-autenticidade-${codigoId}.pdf"`,
      },
    })
  } catch (error) {
    console.error('Erro ao gerar certificado:', error)
    return NextResponse.json(
      { success: false, message: 'Erro ao gerar certificado de autenticidade' },
      { status: 500 }
    )
  }
}

