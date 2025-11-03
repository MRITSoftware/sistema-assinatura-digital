import { NextRequest, NextResponse } from 'next/server'
import { limparDocumentosExpirados } from '@/lib/limpeza-documentos'

/**
 * Endpoint para executar limpeza de documentos expirados
 * Pode ser chamado por cron job ou manualmente
 */
export async function POST(request: NextRequest) {
  try {
    // Verificar autenticação (opcional - pode ser protegido com token secreto)
    const authHeader = request.headers.get('authorization')
    const secretToken = process.env.LIMPEZA_SECRET_TOKEN
    
    if (secretToken && authHeader !== `Bearer ${secretToken}`) {
      return NextResponse.json(
        { success: false, message: 'Não autorizado' },
        { status: 401 }
      )
    }

    const resultado = limparDocumentosExpirados()
    
    return NextResponse.json({
      success: true,
      message: `Limpeza executada com sucesso`,
      removidos: resultado.removidos
    })
  } catch (error) {
    console.error('Erro ao executar limpeza:', error)
    return NextResponse.json(
      { success: false, message: 'Erro ao executar limpeza' },
      { status: 500 }
    )
  }
}

