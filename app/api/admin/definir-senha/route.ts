import { NextRequest, NextResponse } from 'next/server'
import { definirSenhaAdmin } from '@/lib/auth'
import { getDB } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { senha, cpf } = body

    if (!senha || senha.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Senha deve ter pelo menos 6 caracteres' },
        { status: 400 }
      )
    }

    if (!cpf || cpf.replace(/\D/g, '') !== '44966991846') {
      return NextResponse.json(
        { success: false, message: 'CPF de administrador inválido' },
        { status: 403 }
      )
    }

    // Buscar admin por CPF
    const db = getDB()
    const admin = db.prepare('SELECT id, is_admin FROM clientes WHERE cpf = ? AND is_admin = 1').get('44966991846') as any

    if (!admin) {
      return NextResponse.json(
        { success: false, message: 'Administrador não encontrado' },
        { status: 404 }
      )
    }

    const resultado = definirSenhaAdmin(admin.id, senha)

    if (resultado.success && resultado.token) {
      const response = NextResponse.json({
        success: true,
        message: resultado.message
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
      { success: false, message: resultado.message },
      { status: 500 }
    )
  } catch (error) {
    console.error('Erro ao definir senha de admin:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

