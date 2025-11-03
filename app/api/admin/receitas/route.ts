import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { verificarSeAdmin } from '@/lib/auth'
import { getDB } from '@/lib/db'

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

    // Verificar se é admin
    const isAdmin = verificarSeAdmin(tokenValido.clienteId)
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Acesso negado. Apenas administradores.' },
        { status: 403 }
      )
    }

    const db = getDB()

    // Calcular total ganho com pagamentos aprovados
    const receitas = db.prepare(`
      SELECT 
        SUM(valor) as total_ganho,
        COUNT(*) as total_pagamentos,
        SUM(credits_to_add) as total_creditos_vendidos
      FROM pagamentos
      WHERE status = 'approved'
    `).get() as {
      total_ganho: number | null
      total_pagamentos: number | null
      total_creditos_vendidos: number | null
    }

    // Calcular receitas por mês (últimos 6 meses)
    const receitasPorMes = db.prepare(`
      SELECT 
        strftime('%Y-%m', updated_at) as mes,
        SUM(valor) as total_mes,
        COUNT(*) as pagamentos_mes
      FROM pagamentos
      WHERE status = 'approved'
        AND datetime(updated_at) >= datetime('now', '-6 months')
      GROUP BY strftime('%Y-%m', updated_at)
      ORDER BY mes DESC
      LIMIT 6
    `).all() as Array<{
      mes: string
      total_mes: number
      pagamentos_mes: number
    }>

    // Pagamentos pendentes
    const pagamentosPendentes = db.prepare(`
      SELECT COUNT(*) as total
      FROM pagamentos
      WHERE status = 'pending'
    `).get() as { total: number }

    return NextResponse.json({
      success: true,
      totalGanho: receitas.total_ganho || 0,
      totalPagamentos: receitas.total_pagamentos || 0,
      totalCreditosVendidos: receitas.total_creditos_vendidos || 0,
      pagamentosPendentes: pagamentosPendentes.total || 0,
      receitasPorMes: receitasPorMes || []
    })
  } catch (error) {
    console.error('Erro ao buscar receitas:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

