import { NextRequest, NextResponse } from 'next/server'
import { loginClientePorCPF, criarOuAtualizarCliente } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { cpf, nome, email } = body

    if (!cpf) {
      return NextResponse.json(
        { success: false, message: 'CPF é obrigatório' },
        { status: 400 }
      )
    }

    // Limpar CPF (remover formatação)
    const cpfLimpo = cpf.replace(/\D/g, '')

    // Validar CPF (11 dígitos)
    if (cpfLimpo.length !== 11) {
      return NextResponse.json(
        { success: false, message: 'CPF inválido' },
        { status: 400 }
      )
    }

    // Tentar fazer login
    let result = loginClientePorCPF(cpfLimpo)

    // Se precisa de cadastro e foram fornecidos nome e email
    if (result.precisaCadastro && nome && email) {
      // Validar email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { success: false, message: 'Email inválido' },
          { status: 400 }
        )
      }

      // Criar cliente e fazer login
      const cadastroResult = criarOuAtualizarCliente(cpfLimpo, nome, email)
      
      if (cadastroResult.success) {
        // Fazer login após cadastro
        result = loginClientePorCPF(cpfLimpo)
      } else {
        return NextResponse.json(cadastroResult, { status: 400 })
      }
    }

    if (result.success && result.token) {
      // Criar resposta JSON normal (o cliente vai fazer o redirect)
      const response = NextResponse.json({
        success: true,
        message: result.message,
        token: result.token,
        cliente: result.cliente
      })
      // Definir cookie com o token - garantir path
      response.cookies.set('auth-token', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7 // 7 dias
      })
      console.log('Cookie auth-token definido:', result.token.substring(0, 20) + '...')
      return response
    } else {
      // Retornar se precisa de cadastro
      if (result.precisaCadastro) {
        return NextResponse.json({
          success: false,
          precisaCadastro: true,
          message: result.message
        }, { status: 200 })
      }
      return NextResponse.json(result, { status: 401 })
    }
  } catch (error) {
    console.error('Erro no login:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}
