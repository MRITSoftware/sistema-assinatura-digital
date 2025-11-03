import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { obterClientePorId } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Token não fornecido' },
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

    const cliente = obterClientePorId(tokenValido.clienteId)

    if (!cliente) {
      return NextResponse.json(
        { success: false, message: 'Cliente não encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      cliente
    })
  } catch (error) {
    console.error('Erro ao buscar cliente:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}
