import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarSeAdmin } from '@/lib/auth'
import { getDB } from '@/lib/db'

export async function POST(request: NextRequest) {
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

    // Verificar se é admin
    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Apenas administradores.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { nome, cpf, email, creditos_assinatura, ilimitado } = body

    if (!cpf) {
      return NextResponse.json(
        { success: false, message: 'CPF é obrigatório' },
        { status: 400 }
      )
    }

    const cpfLimpo = cpf.replace(/\D/g, '')
    if (cpfLimpo.length !== 11) {
      return NextResponse.json(
        { success: false, message: 'CPF inválido' },
        { status: 400 }
      )
    }

    const db = getDB()

    // Verificar se CPF já existe
    const clienteExistente = db.prepare('SELECT id FROM clientes WHERE cpf = ?').get(cpfLimpo) as any
    if (clienteExistente) {
      return NextResponse.json(
        { success: false, message: 'CPF já cadastrado' },
        { status: 400 }
      )
    }

    // Criar cliente
    const creditos = ilimitado ? 0 : (creditos_assinatura || 1)
    
    const result = db.prepare(`
      INSERT INTO clientes (nome, cpf, email, creditos_assinatura, ilimitado, is_admin)
      VALUES (?, ?, ?, ?, ?, 0)
    `).run(
      nome || null,
      cpfLimpo,
      email || null,
      creditos,
      ilimitado ? 1 : 0
    )

    const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(result.lastInsertRowid) as any

    return NextResponse.json({
      success: true,
      message: 'Cliente criado com sucesso!',
      cliente: {
        id: cliente.id,
        nome: cliente.nome,
        cpf: cliente.cpf,
        email: cliente.email,
        creditos_assinatura: cliente.creditos_assinatura,
        ilimitado: cliente.ilimitado === 1
      }
    })
  } catch (error: any) {
    console.error('Erro ao criar cliente:', error)
    return NextResponse.json(
      { success: false, message: error.message || 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

