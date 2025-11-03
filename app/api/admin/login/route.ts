import { NextRequest, NextResponse } from 'next/server'
import { loginAdmin } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { cpf, senha } = body

    if (!cpf) {
      return NextResponse.json(
        { success: false, message: 'CPF é obrigatório' },
        { status: 400 }
      )
    }

    // Se não tem senha, verificar se precisa definir
    if (!senha || senha === '') {
      const cpfLimpo = cpf.replace(/\D/g, '')
      if (cpfLimpo !== '44966991846') {
        return NextResponse.json(
          { success: false, message: 'CPF de administrador inválido' },
          { status: 401 }
        )
      }

      const db = require('@/lib/db').getDB()
      const admin = db.prepare('SELECT id, senha_admin FROM clientes WHERE cpf = ? AND is_admin = 1').get(cpfLimpo) as any

      if (!admin) {
        return NextResponse.json(
          { success: false, message: 'Administrador não encontrado' },
          { status: 404 }
        )
      }

      if (!admin.senha_admin || admin.senha_admin === '') {
        return NextResponse.json({
          success: false,
          message: 'Defina uma senha para o administrador',
          precisaDefinirSenha: true,
          admin: { id: admin.id, cpf: cpfLimpo }
        })
      }

      return NextResponse.json(
        { success: false, message: 'Senha é obrigatória' },
        { status: 400 }
      )
    }

    const resultado = loginAdmin(cpf, senha)

    if (resultado.success && resultado.token) {
      const response = NextResponse.json({
        success: true,
        message: resultado.message,
        admin: resultado.admin
      })

      // Definir cookie de autenticação
      response.cookies.set('auth-token', resultado.token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7 // 7 dias
      })

      return response
    }

    return NextResponse.json(
      {
        success: false,
        message: resultado.message,
        precisaDefinirSenha: resultado.precisaDefinirSenha,
        admin: resultado.admin
      },
      { status: 401 }
    )
  } catch (error) {
    console.error('Erro ao fazer login de admin:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

