'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import SignaturePad from '@/components/SignaturePad'
import PDFSigner from '@/utils/PDFSigner'
import { notify } from '@/components/Notification'

export default function AssinaturaPage() {
  const router = useRouter()
  const [pdfBase64, setPdfBase64] = useState<string | null>(null)
  const [pdfFileName, setPdfFileName] = useState<string>('')
  const [signatureImage, setSignatureImage] = useState<string | null>(null)
  const [showSignaturePad, setShowSignaturePad] = useState(false)
  const [local, setLocal] = useState('')
  const [dataAssinatura, setDataAssinatura] = useState('')
  const [incluirData, setIncluirData] = useState(true)
  const [signedPdfUrl, setSignedPdfUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showSignedView, setShowSignedView] = useState(false)
  const [totalAssinantes, setTotalAssinantes] = useState(1)
  const [codigoGerado, setCodigoGerado] = useState<string | null>(null)
  const [showCodigoModal, setShowCodigoModal] = useState(false)
  const [clienteNome, setClienteNome] = useState<string>('')
  const [creditos, setCreditos] = useState<number>(0)
  const [ilimitado, setIlimitado] = useState<boolean>(false)
  const [semCreditos, setSemCreditos] = useState<boolean>(false)

  useEffect(() => {
    // Recuperar PDF do sessionStorage
    const pdf = sessionStorage.getItem('pdfToSign')
    const fileName = sessionStorage.getItem('pdfFileName')
    
    if (!pdf || !fileName) {
      router.push('/documentos')
      return
    }

    setPdfBase64(pdf)
    setPdfFileName(fileName)

    // Definir data padrão como hoje
    const hoje = new Date().toISOString().split('T')[0]
    setDataAssinatura(hoje)

    // Buscar nome do cliente logado e créditos
    fetch('/api/clientes/me')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.cliente) {
          if (data.cliente.nome) {
            setClienteNome(data.cliente.nome)
          }
          setCreditos(data.cliente.creditos_assinatura || 0)
          setIlimitado(data.cliente.ilimitado || false)
        }
      })
      .catch(err => console.error('Erro ao buscar cliente:', err))

    // Verificar créditos
    fetch('/api/creditos/verificar')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setCreditos(data.creditos)
          setIlimitado(data.ilimitado)
          setSemCreditos(!data.podeAssinar)
        }
      })
      .catch(err => console.error('Erro ao verificar créditos:', err))
  }, [router])

  const handleSignatureSave = (signature: string) => {
    setSignatureImage(signature)
    setShowSignaturePad(false)
  }

  const handleSignPDF = async () => {
    if (!pdfBase64 || !signatureImage) {
      notify.warning('Por favor, crie uma assinatura')
      return
    }

    setLoading(true)

    try {
      // Converter base64 para File
      const response = await fetch(pdfBase64)
      const blob = await response.blob()
      const file = new File([blob], pdfFileName, { type: 'application/pdf' })

      const signer = new PDFSigner()
      // Se houver múltiplos assinantes, posicionar a primeira considerando o total
      const signedPdfBytes = await signer.signPDF(file, signatureImage, {
        local: local || undefined,
        dataAssinatura: incluirData ? dataAssinatura : undefined,
        incluirData,
        nome: clienteNome || undefined, // Nome do cliente logado
        // Se houver múltiplos assinantes, passar o total para calcular posição
        ...(totalAssinantes > 1 && { 
          indiceAssinatura: 0, // Primeira assinatura
          totalAssinantesEsperado: totalAssinantes // Total de assinantes para distribuir espaço
        })
      })
      
      // Converter para Uint8Array limpo para evitar problemas de tipo
      const pdfData = new Uint8Array(signedPdfBytes)
      const signedBlob = new Blob([pdfData], { type: 'application/pdf' })
      const url = URL.createObjectURL(signedBlob)
      setSignedPdfUrl(url)
      
      // Converter PDF assinado para base64 para salvar
      const reader = new FileReader()
      reader.readAsDataURL(signedBlob)
      
      reader.onloadend = async () => {
        const pdfAssinadoBase64 = reader.result as string
        
        // Salvar assinatura (múltiplos ou único assinante)
        const response = await fetch('/api/codigos/criar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            totalAssinantes,
            pdfBase64,
            pdfAssinadoBase64: totalAssinantes === 1 ? pdfAssinadoBase64 : undefined,
            pdfNome: pdfFileName,
            primeiraAssinatura: {
              assinaturaImage: signatureImage,
              nome: clienteNome || undefined,
              local: local || undefined,
              dataAssinatura: incluirData ? dataAssinatura : undefined
            }
          })
        })

        const data = await response.json()
        if (data.success && data.codigo) {
          // Atualizar créditos
          if (data.creditosRestantes !== undefined) {
            setCreditos(data.creditosRestantes)
            if (data.creditosRestantes === -1) {
              setIlimitado(true)
            } else {
              setIlimitado(false)
            }
          }
          
          // Se houver múltiplos assinantes, mostrar código
          if (totalAssinantes > 1) {
            setCodigoGerado(data.codigo)
            setShowCodigoModal(true)
          } else {
            // Se for assinatura única, ir para visualização
            setShowSignedView(true)
          }
        } else {
          if (data.semCreditos) {
            setSemCreditos(true)
            notify.error('Você não tem créditos disponíveis. Por favor, adquira mais créditos para continuar.')
            router.push('/comprar-creditos')
          } else {
            notify.error('Erro ao salvar assinatura. ' + (data.message || ''))
          }
        }
      }
      
      reader.onerror = () => {
        console.error('Erro ao converter PDF para base64')
        notify.error('Erro ao processar PDF assinado. Tente novamente.')
      }
    } catch (error) {
      console.error('Erro ao assinar PDF:', error)
      notify.error('Erro ao assinar o PDF. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (signedPdfUrl) {
      const link = document.createElement('a')
      link.href = signedPdfUrl
      link.download = `documento-assinado-${Date.now()}.pdf`
      link.click()
    }
  }

  if (semCreditos) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-200">
          <div className="text-center">
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Créditos Insuficientes
            </h2>
            <p className="text-gray-600 mb-6">
              Você não tem créditos disponíveis para criar uma nova assinatura. Adquira mais créditos para continuar.
            </p>
            <div className="space-y-3">
              <button
                onClick={() => router.push('/comprar-creditos')}
                className="w-full bg-indigo-600 text-white py-3 px-6 rounded-xl hover:bg-indigo-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg"
              >
                Comprar Créditos
              </button>
              <button
                onClick={() => router.push('/dashboard')}
                className="w-full bg-gray-200 text-gray-700 py-3 px-6 rounded-xl hover:bg-gray-300 transition-all duration-200 font-semibold"
              >
                Voltar ao Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!pdfBase64) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  // Tela de visualização do PDF assinado
  if (showSignedView && signedPdfUrl) {
    return (
      <div className="min-h-screen">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
            <div className="mb-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h1 className="text-3xl font-bold text-gray-800 mb-2">
                    PDF Assinado com Sucesso!
                  </h1>
                  <p className="text-gray-600">
                    Seu documento foi assinado digitalmente. Você pode visualizá-lo abaixo, baixá-lo ou voltar ao dashboard.
                  </p>
                </div>
                <div className="text-right">
                  <div className="bg-indigo-50 rounded-lg px-4 py-2 border border-indigo-200">
                    <p className="text-xs text-indigo-600 font-semibold uppercase mb-1">
                      {ilimitado ? 'Ilimitado' : 'Créditos'}
                    </p>
                    <p className="text-2xl font-bold text-indigo-700">
                      {ilimitado ? '∞' : creditos}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Visualizador do PDF assinado */}
              <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50">
                <iframe
                  src={signedPdfUrl}
                  className="w-full h-screen max-h-[600px] border border-gray-300 rounded-lg"
                  title="PDF Assinado"
                />
              </div>

              {/* Botões de ação */}
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={handleDownload}
                  className="flex-1 bg-green-600 text-white py-3 px-6 rounded-xl font-semibold hover:bg-green-700 transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <span>📥</span>
                  Baixar PDF Assinado
                </button>
                <button
                  onClick={() => router.push('/dashboard')}
                  className="flex-1 bg-indigo-600 text-white py-3 px-6 rounded-xl font-semibold hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg"
                >
                  Voltar ao Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Configurar Assinatura
            </h1>
            <p className="text-gray-600">
              Configure as opções de assinatura e desenhe sua assinatura
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Coluna Esquerda - Configurações */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-gray-700 mb-4">
                  Informações da Assinatura
                </h2>
                
                <div className="space-y-4">
                  <div>
                    <label htmlFor="totalAssinantes" className="block text-sm font-medium text-gray-700 mb-2">
                      Quantas pessoas vão assinar este documento?
                    </label>
                    <select
                      id="totalAssinantes"
                      value={totalAssinantes}
                      onChange={(e) => setTotalAssinantes(parseInt(e.target.value))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                        <option key={num} value={num}>
                          {num} {num === 1 ? 'pessoa' : 'pessoas'}
                        </option>
                      ))}
                    </select>
                    {totalAssinantes > 1 && (
                      <p className="mt-2 text-sm text-blue-600">
                        Após sua assinatura, um código temporário será gerado para que os outros assinantes possam acessar o documento. O código tem validade de 24 horas.
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="local" className="block text-sm font-medium text-gray-700 mb-2">
                      Local da Assinatura (opcional)
                    </label>
                    <input
                      type="text"
                      id="local"
                      value={local}
                      onChange={(e) => setLocal(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-white font-medium placeholder:text-gray-400"
                      placeholder="Ex: São Paulo, SP"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={incluirData}
                        onChange={(e) => setIncluirData(e.target.checked)}
                        className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                      />
                      <span className="text-sm font-medium text-gray-700">
                        Incluir data na assinatura
                      </span>
                    </label>
                  </div>

                  {incluirData && (
                    <div>
                      <label htmlFor="data" className="block text-sm font-medium text-gray-700 mb-2">
                        Data da Assinatura
                      </label>
                      <input
                        type="date"
                        id="data"
                        value={dataAssinatura}
                        onChange={(e) => setDataAssinatura(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-white font-semibold"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Assinatura
                    </label>
                    {!signatureImage ? (
                      <button
                        onClick={() => setShowSignaturePad(true)}
                        className="w-full bg-indigo-600 text-white py-3 px-4 rounded-xl font-semibold hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg"
                      >
                        Desenhar Assinatura
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50">
                          <p className="text-sm text-gray-600 mb-2">Sua assinatura:</p>
                          <img
                            src={signatureImage}
                            alt="Assinatura"
                            className="max-w-full h-auto border border-gray-300 rounded"
                          />
                        </div>
                    <button
                      onClick={() => {
                        setSignatureImage(null)
                        setShowSignaturePad(false)
                      }}
                      className="w-full bg-gray-500 text-white py-2 px-4 rounded-xl font-semibold hover:bg-gray-600 transition-all duration-200 shadow-md hover:shadow-lg"
                    >
                      Redesenhar Assinatura
                    </button>
                      </div>
                    )}
                  </div>

                  {showSignaturePad && (
                    <div className="border border-gray-300 rounded-lg p-4">
                      <SignaturePad
                        onSave={handleSignatureSave}
                        onCancel={() => setShowSignaturePad(false)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Coluna Direita - Visualização e Ações */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-gray-700 mb-4">
                  Documento
                </h2>
                <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Arquivo:</strong> {pdfFileName}
                  </p>
                  <iframe
                    src={pdfBase64}
                    className="w-full h-96 border border-gray-300 rounded-lg"
                    title="PDF Preview"
                  />
                </div>
              </div>

              {signatureImage && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-green-800 font-semibold mb-3">
                    ✓ Assinatura criada
                  </p>
                  <button
                    onClick={handleSignPDF}
                    disabled={loading}
                    className="w-full bg-green-600 text-white py-3 px-4 rounded-xl font-semibold hover:bg-green-700 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md"
                  >
                    {loading ? 'Assinando...' : 'Assinar PDF'}
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>

      {/* Modal de Código Gerado */}
      {showCodigoModal && codigoGerado && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">
              Código de Assinatura Gerado!
            </h2>
            <p className="text-gray-600 mb-6">
              Compartilhe este código com os outros assinantes. O código tem validade de 24 horas.
            </p>
            
            <div className="bg-indigo-50 border-2 border-indigo-300 rounded-xl p-6 mb-6">
              <p className="text-sm text-gray-600 mb-2 text-center">Código:</p>
              <p className="text-3xl font-bold text-indigo-700 text-center tracking-widest">
                {codigoGerado}
              </p>
            </div>

            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-sm text-blue-800 font-semibold mb-2">
                  Link para compartilhar:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/assinar-codigo?codigo=${codigoGerado}`}
                    readOnly
                    className="flex-1 px-3 py-2 border border-blue-300 rounded-lg text-sm bg-white text-gray-700"
                  />
                  <button
                    onClick={() => {
                      const link = `${window.location.origin}/assinar-codigo?codigo=${codigoGerado}`
                      navigator.clipboard.writeText(link)
                      notify.success('Link copiado para a área de transferência!')
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-semibold"
                  >
                    Copiar Link
                  </button>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(codigoGerado!)
                    notify.success('Código copiado para a área de transferência!')
                  }}
                  className="flex-1 bg-indigo-600 text-white py-3 px-4 rounded-xl font-semibold hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg"
                >
                  Copiar Código
                </button>
                <button
                  onClick={() => {
                    setShowCodigoModal(false)
                    setShowSignedView(true)
                  }}
                  className="flex-1 bg-gray-500 text-white py-3 px-4 rounded-xl font-semibold hover:bg-gray-600 transition-all duration-200 shadow-md hover:shadow-lg"
                >
                  Ver PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
