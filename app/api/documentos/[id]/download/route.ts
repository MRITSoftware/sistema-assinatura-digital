import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { getDB } from '@/lib/db'
import { gerarPDFComAssinaturas } from '@/lib/pdf-com-assinaturas'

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

    if (!codigoId || isNaN(codigoId)) {
      return NextResponse.json(
        { success: false, message: 'ID de documento inválido' },
        { status: 400 }
      )
    }

    const db = getDB()

    // Verificar se o documento pertence ao cliente
    const codigo = db.prepare(`
      SELECT * FROM codigos_assinatura 
      WHERE id = ? AND cliente_criador_id = ?
    `).get(codigoId, tokenValido.clienteId) as any

    if (!codigo) {
      return NextResponse.json(
        { success: false, message: 'Documento não encontrado' },
        { status: 404 }
      )
    }

    // Gerar PDF com todas as assinaturas aplicadas
    const pdfBase64 = await gerarPDFComAssinaturas(codigoId, codigo.pdf_base64)

    // Remover prefixo data:application/pdf;base64, se existir
    const base64Data = pdfBase64.replace(/^data:application\/pdf;base64,/, '')

    // Converter base64 para Uint8Array
    const buffer = Buffer.from(base64Data, 'base64')
    const pdfData = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)

    // Retornar PDF como download
    return new NextResponse(pdfData, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${codigo.pdf_nome.replace('.pdf', '_assinado.pdf')}"`,
        'Content-Length': pdfData.length.toString()
      }
    })
  } catch (error) {
    console.error('Erro ao baixar documento:', error)
    return NextResponse.json(
      { success: false, message: 'Erro ao gerar documento assinado' },
      { status: 500 }
    )
  }
}

