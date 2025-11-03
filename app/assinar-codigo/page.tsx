'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import SignaturePad from '@/components/SignaturePad'
import PDFSigner from '@/utils/PDFSigner'
import { notify } from '@/components/Notification'

function AssinarCodigoContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [codigo, setCodigo] = useState('')
  const [codigoValido, setCodigoValido] = useState(false)
  const [loading, setLoading] = useState(false)
  const [validando, setValidando] = useState(false)
  const [pdfBase64, setPdfBase64] = useState<string | null>(null)
  const [pdfNome, setPdfNome] = useState('')
  const [signatureImage, setSignatureImage] = useState<string | null>(null)
  const [showSignaturePad, setShowSignaturePad] = useState(false)
  const [local, setLocal] = useState('')
  const [dataAssinatura, setDataAssinatura] = useState('')
  const [incluirData, setIncluirData] = useState(true)
  const [nome, setNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const [signedPdfUrl, setSignedPdfUrl] = useState<string | null>(null)
  const [showSignedView, setShowSignedView] = useState(false)

  useEffect(() => {
    // Verificar se há código na URL
    const codigoUrl = searchParams.get('codigo')
    if (codigoUrl) {
      setCodigo(codigoUrl)
      validarCodigo(codigoUrl)
    }
  }, [searchParams])

  const formatarCPF = (valor: string) => {
    const cpfLimpo = valor.replace(/\D/g, '')
    if (cpfLimpo.length <= 11) {
      return cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    }
    return valor
  }

  const validarCodigo = async (codigoValidar: string) => {
    if (!codigoValidar || codigoValidar.length !== 8) {
      setErro('Código inválido. Deve ter 8 caracteres.')
      return
    }

    setValidando(true)
    setErro('')

    try {
      const response = await fetch('/api/codigos/validar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoValidar })
      })

      const data = await response.json()

      if (data.success && data.codigoInfo) {
        setCodigoValido(true)
        // Garantir que o PDF base64 tenha o prefixo correto
        let pdfBase64Data = data.codigoInfo.pdf_base64
        if (!pdfBase64Data.startsWith('data:')) {
          pdfBase64Data = `data:application/pdf;base64,${pdfBase64Data}`
        }
        setPdfBase64(pdfBase64Data)
        setPdfNome(data.codigoInfo.pdf_nome)
        setDataAssinatura(new Date().toISOString().split('T')[0])
      } else {
        setErro(data.message || 'Código inválido ou expirado')
        setCodigoValido(false)
      }
    } catch (error) {
      console.error('Erro ao validar código:', error)
      setErro('Erro ao validar código. Tente novamente.')
      setCodigoValido(false)
    } finally {
      setValidando(false)
    }
  }

  const handleSubmitCodigo = (e: React.FormEvent) => {
    e.preventDefault()
    validarCodigo(codigo)
  }

  const handleSignatureSave = (signature: string) => {
    if (!signature) {
      console.error('Assinatura vazia recebida')
      return
    }
    setSignatureImage(signature)
    setShowSignaturePad(false)
  }

  const handleSignPDF = async () => {
    if (!signatureImage || !nome || !cpf || !email) {
      notify.warning('Por favor, preencha todos os campos obrigatórios e crie uma assinatura')
      return
    }

    const cpfLimpo = cpf.replace(/\D/g, '')
    if (cpfLimpo.length !== 11) {
      notify.warning('CPF inválido')
      return
    }

    if (!pdfBase64) {
      notify.error('PDF não encontrado. Tente validar o código novamente.')
      return
    }

    setLoading(true)

    try {
      // Converter base64 para File
      // Garantir que o pdfBase64 tenha o prefixo correto
      let pdfDataUrl = pdfBase64
      if (!pdfDataUrl.startsWith('data:')) {
        pdfDataUrl = `data:application/pdf;base64,${pdfDataUrl}`
      }
      
      console.log('Tentando fazer fetch do PDF, tamanho:', pdfDataUrl.length)
      const response = await fetch(pdfDataUrl)
      
      if (!response.ok) {
        throw new Error(`Erro ao carregar PDF: ${response.statusText}`)
      }
      
      const blob = await response.blob()
      if (blob.size === 0) {
        throw new Error('PDF vazio ou inválido')
      }
      
      const file = new File([blob], pdfNome, { type: 'application/pdf' })

      // Verificar novamente se signatureImage existe antes de usar
      if (!signatureImage) {
        throw new Error('Assinatura não encontrada. Por favor, desenhe uma assinatura antes de assinar.')
      }

      console.log('Assinando PDF...')
      console.log('signatureImage existe?', !!signatureImage)
      console.log('signatureImage tipo:', typeof signatureImage)
      
      // Buscar quantas assinaturas já foram feitas para calcular posição
      const responseValidacaoAntes = await fetch('/api/codigos/validar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo })
      })
      const validacaoAntes = await responseValidacaoAntes.json()
      const assinaturasJaFeitas = validacaoAntes.success && validacaoAntes.assinantes 
        ? validacaoAntes.assinantes.filter((a: any) => a.assinado).length 
        : 0

      const signer = new PDFSigner()
      // Ao assinar via código, sempre usar página existente (já deve ter a primeira assinatura)
      // O índice é o número de assinaturas já feitas (0 = primeira, 1 = segunda, etc)
      const signedPdfBytes = await signer.signPDF(file, signatureImage, {
        local: local || undefined,
        dataAssinatura: incluirData ? dataAssinatura : undefined,
        incluirData: incluirData,
        usarPaginaExistente: true, // Usar página existente para colocar na mesma página da primeira
        espacoEntreAssinaturas: 140, // Espaço entre assinaturas
        indiceAssinatura: assinaturasJaFeitas, // Usar quantidade de assinaturas já feitas como índice
        nome: nome // Nome do assinante
      })
      
      console.log('PDF assinado com sucesso, tamanho:', signedPdfBytes.length)
      
      // Converter para Uint8Array limpo para evitar problemas de tipo
      const pdfData = new Uint8Array(signedPdfBytes)
      const signedBlob = new Blob([pdfData], { type: 'application/pdf' })
      const url = URL.createObjectURL(signedBlob)
      setSignedPdfUrl(url)

      // Verificar novamente antes de enviar para API
      if (!signatureImage) {
        throw new Error('Assinatura perdida durante o processamento')
      }

      // Salvar assinatura via API
      const responseAssinatura = await fetch('/api/codigos/assinar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo,
          nome,
          cpf: cpfLimpo,
          email,
          assinaturaImage: signatureImage, // Garantir que estamos usando a variável correta
          local: local || undefined,
          dataAssinatura: incluirData ? dataAssinatura : undefined
        })
      })

      const data = await responseAssinatura.json()
      
      if (data.success) {
        // Verificar se todas as assinaturas foram completadas
        const responseValidacao = await fetch('/api/codigos/validar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigo })
        })

        const validacaoData = await responseValidacao.json()
        
        if (validacaoData.success && validacaoData.codigoInfo) {
          // Se todas as assinaturas foram completadas, finalizar documento
          if (validacaoData.codigoInfo.assinaturas_completas >= validacaoData.codigoInfo.total_assinantes) {
            const responseFinalizar = await fetch('/api/codigos/finalizar', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ codigo })
            })

            const finalizarData = await responseFinalizar.json()
            
            if (finalizarData.success && finalizarData.pdfBase64) {
              // Converter base64 para URL
              const response = await fetch(finalizarData.pdfBase64)
              const blob = await response.blob()
              const url = URL.createObjectURL(blob)
              setSignedPdfUrl(url)
              setShowSignedView(true)
            } else {
              notify.error('Erro ao finalizar documento: ' + (finalizarData.message || ''))
            }
          } else {
            // Ainda faltam assinaturas - mostrar PDF parcial
            setShowSignedView(true)
            notify.info('Sua assinatura foi registrada! Ainda faltam outras assinaturas.')
          }
        } else {
          // Se não conseguir validar, mostrar PDF local mesmo
          setShowSignedView(true)
        }
      } else {
        notify.error('Erro ao salvar assinatura: ' + (data.message || ''))
      }
    } catch (error: any) {
      console.error('Erro ao assinar PDF:', error)
      console.error('Stack trace:', error?.stack)
      const errorMessage = error instanceof Error ? error.message : (error?.toString() || 'Erro desconhecido')
      console.error('Detalhes do erro:', errorMessage)
      
      // Verificar se é erro de variável não definida
      if (errorMessage.includes('is not defined') || errorMessage.includes('não está definido')) {
        notify.error(`Erro: ${errorMessage}. Por favor, recarregue a página e tente novamente.`)
      } else {
        notify.error(`Erro ao assinar o PDF: ${errorMessage}. Tente novamente.`)
      }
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

  // Tela de entrada de código
  if (!codigoValido) {
    return (
      <div className="min-h-screen">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-gray-800 mb-2">
                Assinar com Código
              </h1>
              <p className="text-gray-600">
                Digite o código temporário recebido para acessar o documento e assinar
              </p>
            </div>

            <form onSubmit={handleSubmitCodigo} className="space-y-6">
              {erro && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
                  {erro}
                </div>
              )}

              <div>
                <label htmlFor="codigo" className="block text-sm font-medium text-gray-700 mb-2">
                  Código Temporário
                </label>
                <input
                  type="text"
                  id="codigo"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  required
                  maxLength={8}
                  placeholder="ABC12345"
                  disabled={validando}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-center text-2xl font-bold tracking-widest uppercase"
                />
              </div>

              <button
                type="submit"
                disabled={validando || codigo.length !== 8}
                className="w-full bg-indigo-600 text-white py-3 px-4 rounded-xl font-semibold hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md"
              >
                {validando ? 'Validando...' : 'Validar Código'}
              </button>
            </form>
          </div>
        </div>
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
              <h1 className="text-3xl font-bold text-gray-800 mb-2">
                Assinatura Realizada com Sucesso!
              </h1>
              <p className="text-gray-600">
                Seu documento foi assinado digitalmente. Você pode visualizá-lo abaixo ou baixá-lo.
              </p>
            </div>

            <div className="space-y-6">
              <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50">
                <iframe
                  src={signedPdfUrl}
                  className="w-full h-screen max-h-[600px] border border-gray-300 rounded-lg"
                  title="PDF Assinado"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={handleDownload}
                  className="flex-1 bg-green-600 text-white py-3 px-6 rounded-xl font-semibold hover:bg-green-700 transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <span>📥</span>
                  Baixar PDF Assinado
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Tela de assinatura
  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Assinar Documento
            </h1>
            <p className="text-gray-600">
              Preencha suas informações e assine o documento
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Coluna Esquerda - Informações e Assinatura */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-gray-700 mb-4">
                  Informações do Assinante
                </h2>
                
                <div className="space-y-4">
                  <div>
                    <label htmlFor="nome" className="block text-sm font-medium text-gray-700 mb-2">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      id="nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                      placeholder="Seu nome completo"
                    />
                  </div>

                  <div>
                    <label htmlFor="cpf" className="block text-sm font-medium text-gray-700 mb-2">
                      CPF *
                    </label>
                    <input
                      type="text"
                      id="cpf"
                      value={cpf}
                      onChange={(e) => setCpf(formatarCPF(e.target.value))}
                      required
                      maxLength={14}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                      placeholder="000.000.000-00"
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                      Email *
                    </label>
                    <input
                      type="email"
                      id="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                      placeholder="seu@email.com"
                    />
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
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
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
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Assinatura *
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

              {signatureImage && nome && cpf && email && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <p className="text-sm text-green-800 font-semibold mb-3">
                    ✓ Tudo pronto para assinar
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

            {/* Coluna Direita - Visualização do PDF */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">
                Documento
              </h2>
              <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
                <p className="text-sm text-gray-600 mb-2">
                  <strong>Arquivo:</strong> {pdfNome}
                </p>
                <iframe
                  src={pdfBase64!}
                  className="w-full h-96 border border-gray-300 rounded-lg"
                  title="PDF Preview"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AssinarCodigoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <AssinarCodigoContent />
    </Suspense>
  )
}

