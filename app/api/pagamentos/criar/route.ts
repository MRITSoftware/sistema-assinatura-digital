import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { criarPreferenciaPagamento } from '@/lib/mercadopago'
import { verificarCreditosDisponiveis } from '@/lib/creditos'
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

    const body = await request.json()
    const { quantidadeCreditos } = body

    const qtdCreditos = quantidadeCreditos && quantidadeCreditos > 0 ? quantidadeCreditos : 1

    // Criar preferência de pagamento no Mercado Pago
    let pagamento
    try {
      pagamento = await criarPreferenciaPagamento(tokenValido.clienteId, qtdCreditos)
    } catch (error: any) {
      console.error('Erro ao chamar criarPreferenciaPagamento:', error)
      return NextResponse.json(
        { success: false, message: error?.message || 'Erro ao criar pagamento no Mercado Pago' },
        { status: 500 }
      )
    }

    if (!pagamento.success || !pagamento.preferenceId) {
      console.error('Pagamento não criado com sucesso:', pagamento)
      return NextResponse.json(
        { success: false, message: pagamento.message || 'Erro ao criar pagamento' },
        { status: 500 }
      )
    }

    // Salvar pagamento no banco
    const db = getDB()
    const valorTotal = qtdCreditos * 2.0 // R$ 2,00 por crédito

    db.prepare(`
      INSERT INTO pagamentos 
      (cliente_id, payment_id, status, valor, qr_code, qr_code_base64, ticket_url, preference_id, credits_to_add)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?)
    `).run(
      tokenValido.clienteId,
      pagamento.preferenceId,
      valorTotal,
      pagamento.qrCode || null,
      pagamento.qrCodeBase64 || null,
      pagamento.ticketUrl || null,
      pagamento.preferenceId,
      qtdCreditos
    )

    return NextResponse.json({
      success: true,
      preferenceId: pagamento.preferenceId,
      qrCode: pagamento.qrCode,
      qrCodeBase64: pagamento.qrCodeBase64,
      ticketUrl: pagamento.ticketUrl,
      valorTotal,
      quantidadeCreditos: qtdCreditos
    })
  } catch (error) {
    console.error('Erro ao criar pagamento:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

