import { NextRequest, NextResponse } from 'next/server'
import { criarOuAtualizarCliente } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { nome, cpf, email } = body

    // Validações básicas
    if (!nome || !cpf || !email) {
      return NextResponse.json(
        { success: false, message: 'Nome, CPF e email são obrigatórios' },
        { status: 400 }
      )
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, message: 'Email inválido' },
        { status: 400 }
      )
    }

    // Validar CPF (formato básico)
    const cpfLimpo = cpf.replace(/\D/g, '')
    if (cpfLimpo.length !== 11) {
      return NextResponse.json(
        { success: false, message: 'CPF inválido' },
        { status: 400 }
      )
    }

    const result = criarOuAtualizarCliente(cpfLimpo, nome, email)

    if (result.success) {
      return NextResponse.json(result, { status: result.isNew ? 201 : 200 })
    } else {
      return NextResponse.json(result, { status: 400 })
    }
  } catch (error) {
    console.error('Erro no cadastro:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}
