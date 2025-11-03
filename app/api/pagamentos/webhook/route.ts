import { NextRequest, NextResponse } from 'next/server'
import { verificarPagamento } from '@/lib/mercadopago'
import { adicionarCreditos } from '@/lib/creditos'
import { getDB } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Mercado Pago envia diferentes tipos de notificações
    const type = body.type
    const data = body.data

    if (!data || !data.id) {
      return NextResponse.json({ received: true })
    }

    const paymentId = data.id.toString()

    // Verificar status do pagamento
    const verificacao = await verificarPagamento(paymentId)

    if (!verificacao.success || !verificacao.approved) {
      // Se não foi aprovado, apenas atualizar status
      const db = getDB()
      db.prepare(`
        UPDATE pagamentos 
        SET status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE payment_id = ?
      `).run(verificacao.status || 'rejected', paymentId)

      return NextResponse.json({ received: true })
    }

    // Buscar pagamento no banco
    const db = getDB()
    const pagamento = db.prepare(`
      SELECT * FROM pagamentos WHERE payment_id = ?
    `).get(paymentId) as any

    if (!pagamento) {
      console.error('Pagamento não encontrado no banco:', paymentId)
      return NextResponse.json({ received: true })
    }

    // Se já foi processado, não processar novamente
    if (pagamento.status === 'approved') {
      return NextResponse.json({ received: true })
    }

    // Atualizar status do pagamento
    db.prepare(`
      UPDATE pagamentos 
      SET status = 'approved', updated_at = CURRENT_TIMESTAMP
      WHERE payment_id = ?
    `).run(paymentId)

    // Adicionar créditos ao cliente
    const resultado = adicionarCreditos(pagamento.cliente_id, pagamento.credits_to_add)

    if (resultado.success) {
      console.log(`Créditos adicionados ao cliente ${pagamento.cliente_id}: ${pagamento.credits_to_add}`)
    } else {
      console.error('Erro ao adicionar créditos:', resultado.message)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Erro no webhook do Mercado Pago:', error)
    // Sempre retornar 200 para o Mercado Pago não tentar novamente indefinidamente
    return NextResponse.json({ received: true })
  }
}

// GET para verificação de webhook (Mercado Pago pode fazer GET primeiro)
export async function GET() {
  return NextResponse.json({ status: 'ok' })
}

