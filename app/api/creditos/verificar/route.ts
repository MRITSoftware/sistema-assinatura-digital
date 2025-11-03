import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarCreditosDisponiveis } from '@/lib/creditos'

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

    const verificação = verificarCreditosDisponiveis(tokenValido.clienteId)

    return NextResponse.json({
      success: true,
      podeAssinar: verificação.podeAssinar,
      creditos: verificação.creditos,
      ilimitado: verificação.ilimitado,
      message: verificação.message
    })
  } catch (error) {
    console.error('Erro ao verificar créditos:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

