'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { notify } from '@/components/Notification'

function ComprarCreditosContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [quantidadeCreditos, setQuantidadeCreditos] = useState(1)
  const [loading, setLoading] = useState(false)
  const [pagamento, setPagamento] = useState<any>(null)
  const [creditos, setCreditos] = useState<number>(0)
  const [ilimitado, setIlimitado] = useState<boolean>(false)
  const [statusPagamento, setStatusPagamento] = useState<string | null>(null)

  useEffect(() => {
    // Verificar créditos atuais
    fetch('/api/creditos/verificar')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setCreditos(data.creditos)
          setIlimitado(data.ilimitado)
        }
      })
      .catch(err => console.error('Erro ao verificar créditos:', err))

    // Verificar status de pagamento na URL
    const status = searchParams.get('status')
    if (status) {
      setStatusPagamento(status)
      if (status === 'success') {
        // Recarregar créditos após pagamento bem-sucedido
        setTimeout(() => {
          fetch('/api/creditos/verificar')
            .then(res => res.json())
            .then(data => {
              if (data.success) {
                setCreditos(data.creditos)
                setIlimitado(data.ilimitado)
              }
            })
        }, 2000)
      }
    }
  }, [searchParams])

  const handleComprar = async () => {
    if (quantidadeCreditos < 1) {
      notify.warning('Selecione pelo menos 1 crédito')
      return
    }

    setLoading(true)

    try {
      // Adicionar timeout de 30 segundos
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 30000)

      const response = await fetch('/api/pagamentos/criar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantidadeCreditos
        }),
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      // Verificar se a resposta foi bem-sucedida
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Erro desconhecido' }))
        throw new Error(errorData.message || `Erro HTTP: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        setPagamento(data)
        notify.success('Pagamento gerado com sucesso!')
      } else {
        notify.error('Erro ao criar pagamento: ' + (data.message || 'Erro desconhecido'))
      }
    } catch (error: any) {
      console.error('Erro ao criar pagamento:', error)
      
      if (error.name === 'AbortError') {
        notify.error('A requisição demorou muito tempo. Tente novamente.')
      } else {
        notify.error('Erro ao criar pagamento: ' + (error.message || 'Tente novamente.'))
      }
    } finally {
      setLoading(false)
    }
  }

  const valorTotal = quantidadeCreditos * 2.0

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-indigo-600 hover:text-indigo-700 font-semibold mb-4 inline-flex items-center"
          >
            ← Voltar ao Dashboard
          </button>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Comprar Créditos
          </h1>
          <p className="text-gray-600">
            Adquira créditos para assinar documentos digitalmente. Cada crédito permite criar um link de assinatura para múltiplas pessoas.
          </p>
        </div>

        {/* Mensagem de status de pagamento */}
        {statusPagamento === 'success' && (
          <div className="notification-success mb-6">
            <div className="flex items-center">
              <svg className="h-5 w-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <p className="font-semibold">Pagamento aprovado! Seus créditos foram adicionados com sucesso.</p>
            </div>
          </div>
        )}

        {statusPagamento === 'failure' && (
          <div className="notification-error mb-6">
            <div className="flex items-center">
              <svg className="h-5 w-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <p className="font-semibold">Pagamento falhou. Por favor, tente novamente.</p>
            </div>
          </div>
        )}

        {statusPagamento === 'pending' && (
          <div className="notification-warning mb-6">
            <div className="flex items-center">
              <svg className="h-5 w-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
              </svg>
              <p className="font-semibold">Pagamento pendente. Aguardando confirmação.</p>
            </div>
          </div>
        )}

        {/* Informações de créditos atuais */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Seus Créditos Atuais</h2>
          <div className="flex items-center space-x-4">
            <div className={`px-6 py-4 rounded-lg ${ilimitado ? 'bg-green-50 border-2 border-green-200' : 'bg-indigo-50 border-2 border-indigo-200'}`}>
              <p className="text-sm font-semibold text-gray-600 uppercase mb-1">
                {ilimitado ? 'Status' : 'Disponíveis'}
              </p>
              <p className={`text-3xl font-bold ${ilimitado ? 'text-green-700' : 'text-indigo-700'}`}>
                {ilimitado ? 'Ilimitado' : creditos}
              </p>
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-600">
                {ilimitado 
                  ? 'Você tem créditos ilimitados e pode assinar quantos documentos quiser.'
                  : `Cada crédito permite criar um link de assinatura para múltiplas pessoas assinarem um documento.`
                }
              </p>
            </div>
          </div>
        </div>

        {!pagamento ? (
          <>
            {/* Seleção de quantidade */}
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-gray-100">
              <h2 className="text-xl font-semibold text-gray-800 mb-6">
                Quantos créditos deseja comprar?
              </h2>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                {[1, 3, 5, 10].map((qtd) => (
                  <button
                    key={qtd}
                    onClick={() => setQuantidadeCreditos(qtd)}
                    className={`py-4 px-6 rounded-xl border-2 transition-all duration-200 font-semibold ${
                      quantidadeCreditos === qtd
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-2xl font-bold mb-1">{qtd}</div>
                    <div className="text-xs text-gray-500">crédito{qtd > 1 ? 's' : ''}</div>
                  </button>
                ))}
              </div>

              <div className="border-t border-gray-200 pt-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-700 font-semibold">Quantidade:</span>
                  <span className="text-xl font-bold text-gray-800">{quantidadeCreditos} crédito{quantidadeCreditos > 1 ? 's' : ''}</span>
                </div>
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-700 font-semibold">Valor unitário:</span>
                  <span className="text-xl font-bold text-gray-800">R$ 2,00</span>
                </div>
                <div className="flex justify-between items-center text-xl font-bold text-indigo-700 pt-4 border-t-2 border-indigo-200">
                  <span>Total:</span>
                  <span>R$ {valorTotal.toFixed(2).replace('.', ',')}</span>
                </div>
              </div>

              <button
                onClick={handleComprar}
                disabled={loading}
                className="w-full mt-6 bg-indigo-600 text-white py-4 px-6 rounded-xl hover:bg-indigo-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Processando...' : 'Gerar Pagamento'}
              </button>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Pagamento Gerado com Sucesso!
              </h2>
              <p className="text-gray-600">
                Escaneie o QR Code ou clique no link para efetuar o pagamento
              </p>
            </div>

            <div className="space-y-6">
              {/* QR Code */}
              {pagamento.qrCodeBase64 && (
                <div className="text-center">
                  <div className="inline-block bg-white p-4 rounded-lg border-2 border-gray-200">
                    <img 
                      src={pagamento.qrCodeBase64} 
                      alt="QR Code" 
                      className="w-64 h-64"
                    />
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    Escaneie com o app do Mercado Pago
                  </p>
                </div>
              )}

              {/* Link de pagamento */}
              {pagamento.ticketUrl && (
                <div className="text-center">
                  <a
                    href={pagamento.ticketUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block bg-indigo-600 text-white py-3 px-8 rounded-xl hover:bg-indigo-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg"
                  >
                    Pagar via Mercado Pago
                  </a>
                </div>
              )}

              {/* Informações do pagamento */}
              <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Quantidade:</span>
                    <span className="font-semibold text-gray-800">{pagamento.quantidadeCreditos} crédito{pagamento.quantidadeCreditos > 1 ? 's' : ''}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Valor total:</span>
                    <span className="font-semibold text-gray-800">R$ {pagamento.valorTotal.toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <p className="text-sm text-gray-500 mb-4">
                  Após o pagamento ser confirmado, seus créditos serão adicionados automaticamente.
                </p>
                <button
                  onClick={() => {
                    setPagamento(null)
                    // Recarregar créditos
                    fetch('/api/creditos/verificar')
                      .then(res => res.json())
                      .then(data => {
                        if (data.success) {
                          setCreditos(data.creditos)
                          setIlimitado(data.ilimitado)
                        }
                      })
                  }}
                  className="text-indigo-600 hover:text-indigo-700 font-semibold"
                >
                  Gerar novo pagamento
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ComprarCreditosPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <ComprarCreditosContent />
    </Suspense>
  )
}

