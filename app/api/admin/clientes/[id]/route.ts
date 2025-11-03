import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarSeAdmin } from '@/lib/auth'
import { getDB } from '@/lib/db'

export async function DELETE(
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

    // Verificar se é admin
    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Apenas administradores.' },
        { status: 403 }
      )
    }

    const clienteId = parseInt(params.id)

    if (!clienteId || isNaN(clienteId)) {
      return NextResponse.json(
        { success: false, message: 'ID de cliente inválido' },
        { status: 400 }
      )
    }

    // Não permitir deletar o próprio admin
    const db = getDB()
    const cliente = db.prepare('SELECT is_admin FROM clientes WHERE id = ?').get(clienteId) as any
    
    if (cliente?.is_admin === 1) {
      return NextResponse.json(
        { success: false, message: 'Não é possível deletar o administrador' },
        { status: 403 }
      )
    }

    // Deletar cliente
    db.prepare('DELETE FROM clientes WHERE id = ?').run(clienteId)

    return NextResponse.json({
      success: true,
      message: 'Cliente deletado com sucesso!'
    })
  } catch (error) {
    console.error('Erro ao deletar cliente:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

export async function PATCH(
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

    // Verificar se é admin
    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Apenas administradores.' },
        { status: 403 }
      )
    }

    const clienteId = parseInt(params.id)
    const body = await request.json()
    const { nome, email, creditos_assinatura, ilimitado } = body

    if (!clienteId || isNaN(clienteId)) {
      return NextResponse.json(
        { success: false, message: 'ID de cliente inválido' },
        { status: 400 }
      )
    }

    const db = getDB()

    // Atualizar cliente
    if (ilimitado !== undefined) {
      db.prepare(`
        UPDATE clientes 
        SET nome = COALESCE(?, nome),
            email = COALESCE(?, email),
            ilimitado = ?,
            creditos_assinatura = CASE WHEN ? = 1 THEN 0 ELSE COALESCE(?, creditos_assinatura) END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(nome || null, email || null, ilimitado ? 1 : 0, ilimitado ? 1 : 0, creditos_assinatura || null, clienteId)
    } else if (creditos_assinatura !== undefined) {
      db.prepare(`
        UPDATE clientes 
        SET nome = COALESCE(?, nome),
            email = COALESCE(?, email),
            creditos_assinatura = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(nome || null, email || null, creditos_assinatura, clienteId)
    } else {
      db.prepare(`
        UPDATE clientes 
        SET nome = COALESCE(?, nome),
            email = COALESCE(?, email),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(nome || null, email || null, clienteId)
    }

    const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(clienteId) as any

    return NextResponse.json({
      success: true,
      message: 'Cliente atualizado com sucesso!',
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
    console.error('Erro ao atualizar cliente:', error)
    return NextResponse.json(
      { success: false, message: error.message || 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

