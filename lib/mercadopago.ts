import { MercadoPagoConfig, Preference, Payment } from 'mercadopago'
import QRCode from 'qrcode'

// Configuração do Mercado Pago
const client = new MercadoPagoConfig({
  accessToken: 'APP_USR-3472086984963081-053123-9b1a4a027169af10a5ebd9940a75d7ee-208507556',
  options: {
    timeout: 10000,
    idempotencyKey: 'abc'
  }
})

const preference = new Preference(client)
const payment = new Payment(client)

/**
 * Cria uma preferência de pagamento no Mercado Pago
 */
export async function criarPreferenciaPagamento(
  clienteId: number,
  quantidadeCreditos: number = 1
): Promise<{
  success: boolean
  preferenceId?: string
  qrCode?: string
  qrCodeBase64?: string
  ticketUrl?: string
  message?: string
}> {
  try {
    // Valor: R$ 2,00 por crédito
    const valorUnitario = 2.0
    const valorTotal = valorUnitario * quantidadeCreditos

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.esign.mrit.com.br'
    
    // Configuração da preferência de pagamento
    const body: any = {
      items: [
        {
          id: `creditos-${clienteId}-${Date.now()}`,
          title: `${quantidadeCreditos} Crédito(s) - eSign MRIT`,
          description: `Créditos para assinatura digital de PDF no eSign`,
          quantity: quantidadeCreditos,
          unit_price: valorUnitario,
          currency_id: 'BRL'
        }
      ],
      back_urls: {
        success: `${baseUrl}/comprar-creditos?status=success`,
        failure: `${baseUrl}/comprar-creditos?status=failure`,
        pending: `${baseUrl}/comprar-creditos?status=pending`
      },
      payment_methods: {
        excluded_payment_types: [],
        excluded_payment_methods: [],
        default_installments: 1
      },
      statement_descriptor: 'MRIT eSign',
      external_reference: `creditos-${clienteId}-${Date.now()}`,
      metadata: {
        cliente_id: clienteId.toString(),
        quantidade_creditos: quantidadeCreditos.toString()
      },
      notification_url: `${baseUrl}/api/pagamentos/webhook`,
      // Configurações adicionais para garantir que o pagamento funcione
      binary_mode: false,
      expires: false
    }

    console.log('Criando preferência de pagamento com body:', JSON.stringify(body, null, 2))

    let response
    try {
      // Adicionar timeout para evitar travamento
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Timeout: Mercado Pago não respondeu em 30 segundos')), 30000)
      })

      const createPromise = preference.create({ body })
      
      response = await Promise.race([createPromise, timeoutPromise]) as any
      console.log('Resposta do Mercado Pago recebida com sucesso')
      console.log('ID da preferência:', response.id)
      console.log('Init Point:', response.init_point || response.sandbox_init_point)
      console.log('Point of Interaction:', JSON.stringify(response.point_of_interaction, null, 2))
    } catch (error: any) {
      console.error('Erro ao criar preferência no Mercado Pago:', error)
      console.error('Detalhes do erro:', {
        message: error?.message,
        cause: error?.cause,
        stack: error?.stack
      })
      throw error
    }

    // URL de pagamento (checkout do Mercado Pago)
    // A preferência retorna init_point para produção ou sandbox_init_point para testes
    const ticketUrl = response.init_point || response.sandbox_init_point || ''
    
    if (!ticketUrl) {
      console.error('AVISO: URL de pagamento não encontrada na resposta do Mercado Pago')
      console.error('Resposta completa:', JSON.stringify(response, null, 2))
    }

    // Gerar QR Code para pagamento (para PIX)
    // Nota: O QR Code só é gerado quando o pagamento é iniciado, não na criação da preferência
    let qrCodeBase64 = ''
    let qrCodeText = ''
    
    // Verificar se há QR Code disponível (geralmente só existe após iniciar o pagamento)
    if (response.point_of_interaction?.transaction_data?.qr_code) {
      qrCodeText = response.point_of_interaction.transaction_data.qr_code
      
      try {
        qrCodeBase64 = await QRCode.toDataURL(qrCodeText, {
          errorCorrectionLevel: 'M',
          type: 'image/png',
          width: 300
        })
      } catch (error) {
        console.error('Erro ao gerar QR Code:', error)
      }
    } else if (response.point_of_interaction?.transaction_data?.qr_code_base64) {
      // Se já vier em base64
      qrCodeBase64 = `data:image/png;base64,${response.point_of_interaction.transaction_data.qr_code_base64}`
      qrCodeText = response.point_of_interaction.transaction_data.qr_code || ''
    }

    return {
      success: true,
      preferenceId: response.id || '',
      qrCode: qrCodeText,
      qrCodeBase64,
      ticketUrl
    }
  } catch (error: any) {
    console.error('Erro ao criar preferência de pagamento:', error)
    console.error('Detalhes do erro:', JSON.stringify(error, null, 2))
    
    // Capturar mensagem de erro mais detalhada
    let errorMessage = 'Erro ao criar pagamento no Mercado Pago'
    
    if (error?.message) {
      errorMessage = error.message
    } else if (error?.cause?.message) {
      errorMessage = error.cause.message
    } else if (typeof error === 'string') {
      errorMessage = error
    }
    
    return {
      success: false,
      message: errorMessage
    }
  }
}

/**
 * Verifica o status de um pagamento
 */
export async function verificarPagamento(paymentId: string): Promise<{
  success: boolean
  status?: string
  approved?: boolean
  message?: string
}> {
  try {
    const response = await payment.get({ id: paymentId })

    return {
      success: true,
      status: response.status || '',
      approved: response.status === 'approved'
    }
  } catch (error: any) {
    console.error('Erro ao verificar pagamento:', error)
    return {
      success: false,
      message: error.message || 'Erro ao verificar pagamento'
    }
  }
}

