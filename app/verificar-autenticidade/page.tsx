'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { notify } from '@/components/Notification'
import Link from 'next/link'

interface DadosAutenticidade {
  assinanteId: number
  codigoId: number
  nome: string
  cpf: string
  email: string
  dataAssinatura: string
  local?: string
  ipAddress?: string
  userAgent?: string
  documentoNome: string
}

interface InformacoesDocumento {
  documento: {
    id: number
    nome: string
    criadoEm: string
    totalAssinantes: number
    assinaturasCompletas: number
  }
  assinantes: Array<{
    nome: string
    cpf: string
    email: string
    dataAssinatura: string
    local?: string
    hashAssinatura: string
    ipAddress?: string
    userAgent?: string
  }>
}

function VerificarAutenticidadeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [hashAssinatura, setHashAssinatura] = useState('')
  const [codigoDocumento, setCodigoDocumento] = useState('')
  const [tipoBusca, setTipoBusca] = useState<'hash' | 'codigo'>('hash')
  const [loading, setLoading] = useState(false)

  const [resultado, setResultado] = useState<{
    tipo: 'hash' | 'codigo'
    dados?: DadosAutenticidade
    informacoes?: InformacoesDocumento
    valida: boolean
    message?: string
  } | null>(null)

  useEffect(() => {
    // Verificar se há código na URL
    const codigo = searchParams.get('codigo')
    if (codigo) {
      setCodigoDocumento(codigo)
      setTipoBusca('codigo')
    }
    
    // Verificar se há hash na URL
    const hash = searchParams.get('hash')
    if (hash) {
      setHashAssinatura(hash)
      setTipoBusca('hash')
    }
  }, [searchParams])

  const handleVerificarHash = async () => {
    if (!hashAssinatura.trim()) {
      notify.warning('Por favor, informe o hash de assinatura')
      return
    }

    setLoading(true)
    setResultado(null)

    try {
      const response = await fetch('/api/documentos/verificar-autenticidade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hashAssinatura: hashAssinatura.trim() })
      })

      const data = await response.json()

      if (data.success && data.valida && data.dados) {
        setResultado({
          tipo: 'hash',
          dados: data.dados,
          valida: true
        })
        notify.success('Assinatura verificada com sucesso!')
      } else {
        setResultado({
          tipo: 'hash',
          valida: false,
          message: data.message || 'Hash inválido'
        })
        notify.error(data.message || 'Hash de assinatura não encontrado')
      }
    } catch (error) {
      console.error('Erro ao verificar hash:', error)
      notify.error('Erro ao verificar autenticidade')
    } finally {
      setLoading(false)
    }
  }

  const handleVerificarCodigo = async () => {
    if (!codigoDocumento.trim()) {
      notify.warning('Por favor, informe o código do documento')
      return
    }

    setLoading(true)
    setResultado(null)

    try {
      // Verificar se é um número (ID) ou um código de 8 caracteres
      const codigoInput = codigoDocumento.trim()
      let codigoId: number | null = null

      if (/^\d+$/.test(codigoInput)) {
        // Se for apenas números, tratar como ID direto
        codigoId = parseInt(codigoInput)
      } else if (codigoInput.length === 8) {
        // Se for código de 8 caracteres, validar primeiro
        const responseValidacao = await fetch('/api/codigos/validar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigo: codigoInput.toUpperCase() })
        })

        const validacaoData = await responseValidacao.json()

        if (!validacaoData.success || !validacaoData.codigoInfo) {
          notify.error('Código de documento inválido')
          setResultado({
            tipo: 'codigo',
            valida: false,
            message: 'Código de documento inválido'
          })
          setLoading(false)
          return
        }

        codigoId = validacaoData.codigoInfo.id
      } else {
        notify.error('Código inválido. Use o código de 8 caracteres ou o ID numérico do documento')
        setResultado({
          tipo: 'codigo',
          valida: false,
          message: 'Código inválido'
        })
        setLoading(false)
        return
      }

      // Buscar informações de autenticidade
      const response = await fetch('/api/documentos/verificar-autenticidade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigoId })
      })

      const data = await response.json()

      if (data.success && data.informacoes) {
        setResultado({
          tipo: 'codigo',
          informacoes: data.informacoes,
          valida: true
        })
        notify.success('Informações do documento encontradas!')
      } else {
        setResultado({
          tipo: 'codigo',
          valida: false,
          message: data.message || 'Erro ao buscar informações'
        })
        notify.error(data.message || 'Erro ao buscar informações do documento')
      }
    } catch (error) {
      console.error('Erro ao verificar código:', error)
      notify.error('Erro ao verificar autenticidade')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header com botão voltar */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.back()}
                className="text-gray-600 hover:text-gray-900 font-medium transition-colors flex items-center gap-2 px-3 py-2 rounded-md hover:bg-gray-50"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Voltar
              </button>
              <div className="bg-blue-600 rounded-full p-3">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="text-sm text-gray-600 hover:text-gray-900 font-medium transition-colors"
              >
                Dashboard
              </Link>
            </div>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Verificar Autenticidade de Assinatura
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Confirme a autenticidade de uma assinatura digital usando o hash único
            </p>
          </div>
        </div>

        {/* Seleção de tipo de busca */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-gray-100">
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => {
                setTipoBusca('hash')
                setResultado(null)
                setHashAssinatura('')
              }}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
                tipoBusca === 'hash'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Buscar por Hash
            </button>
            <button
              onClick={() => {
                setTipoBusca('codigo')
                setResultado(null)
                setCodigoDocumento('')
              }}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
                tipoBusca === 'codigo'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Buscar por Código do Documento
            </button>
          </div>

          {tipoBusca === 'hash' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hash de Assinatura
                </label>
                <input
                  type="text"
                  value={hashAssinatura}
                  onChange={(e) => setHashAssinatura(e.target.value)}
                  placeholder="Cole aqui o hash da assinatura..."
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono"
                />
                <p className="mt-2 text-xs text-gray-500">
                  O hash é um código único gerado automaticamente para cada assinatura. 
                  Ele pode ser encontrado no certificado de autenticidade do documento.
                </p>
              </div>
              <button
                onClick={handleVerificarHash}
                disabled={loading || !hashAssinatura.trim()}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Verificando...' : 'Verificar Hash'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Código do Documento
                </label>
                <input
                  type="text"
                  value={codigoDocumento}
                  onChange={(e) => setCodigoDocumento(e.target.value.toUpperCase())}
                  placeholder="Digite o código do documento (ex: ABC12345)"
                  maxLength={8}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono uppercase"
                />
                <p className="mt-2 text-xs text-gray-500">
                  O código do documento foi fornecido quando o documento foi criado.
                </p>
              </div>
              <button
                onClick={handleVerificarCodigo}
                disabled={loading || !codigoDocumento.trim()}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Verificando...' : 'Verificar Código'}
              </button>
            </div>
          )}
        </div>

        {/* Resultado */}
        {resultado && (
          <div className={`rounded-xl shadow-lg p-6 border-2 ${
            resultado.valida
              ? 'bg-green-50 border-green-200'
              : 'bg-red-50 border-red-200'
          }`}>
            {resultado.valida ? (
              <>
                {resultado.tipo === 'hash' && resultado.dados && (
                  <div>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="bg-green-600 rounded-full p-2">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-green-900">
                          ✓ Assinatura Verificada
                        </h2>
                        <p className="text-sm text-green-700">
                          Esta assinatura é autêntica e foi registrada no sistema
                        </p>
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-6 space-y-4">
                      <div className="border-b border-gray-200 pb-4">
                        <h3 className="font-bold text-gray-900 mb-4">Dados do Documento</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Nome do Documento</p>
                            <p className="font-semibold text-gray-900">{resultado.dados.documentoNome}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">ID do Código</p>
                            <p className="font-semibold text-gray-900">#{resultado.dados.codigoId}</p>
                          </div>
                        </div>
                      </div>

                      <div className="border-b border-gray-200 pb-4">
                        <h3 className="font-bold text-gray-900 mb-4">Dados do Assinante</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Nome</p>
                            <p className="font-semibold text-gray-900">{resultado.dados.nome}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">CPF</p>
                            <p className="font-semibold text-gray-900">{resultado.dados.cpf}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Email</p>
                            <p className="font-semibold text-gray-900">{resultado.dados.email}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Data/Hora da Assinatura</p>
                            <p className="font-semibold text-gray-900">
                              {new Date(resultado.dados.dataAssinatura).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          {resultado.dados.local && (
                            <div>
                              <p className="text-xs text-gray-500 mb-1">Local</p>
                              <p className="font-semibold text-gray-900">{resultado.dados.local}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-bold text-gray-900 mb-4">Informações de Auditoria</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {resultado.dados.ipAddress && (
                            <div>
                              <p className="text-xs text-gray-500 mb-1">Endereço IP</p>
                              <p className="font-mono text-sm text-gray-700">{resultado.dados.ipAddress}</p>
                            </div>
                          )}
                          {resultado.dados.userAgent && (
                            <div className="md:col-span-2">
                              <p className="text-xs text-gray-500 mb-1">User-Agent</p>
                              <p className="font-mono text-xs text-gray-700 break-all">{resultado.dados.userAgent}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {resultado.tipo === 'codigo' && resultado.informacoes && (
                  <div>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="bg-green-600 rounded-full p-2">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-green-900">
                          ✓ Documento Encontrado
                        </h2>
                        <p className="text-sm text-green-700">
                          Informações completas de autenticidade do documento
                        </p>
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-6 space-y-6">
                      {/* Informações do Documento */}
                      <div>
                        <h3 className="font-bold text-gray-900 mb-4">Documento</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Nome</p>
                            <p className="font-semibold text-gray-900">{resultado.informacoes.documento.nome}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Criado em</p>
                            <p className="font-semibold text-gray-900">
                              {new Date(resultado.informacoes.documento.criadoEm).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Total de Assinantes</p>
                            <p className="font-semibold text-gray-900">{resultado.informacoes.documento.totalAssinantes}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">Assinaturas Completas</p>
                            <p className="font-semibold text-gray-900">{resultado.informacoes.documento.assinaturasCompletas}</p>
                          </div>
                        </div>
                      </div>

                      {/* Lista de Assinantes */}
                      <div>
                        <h3 className="font-bold text-gray-900 mb-4">Assinantes ({resultado.informacoes.assinantes.length})</h3>
                        <div className="space-y-4">
                          {resultado.informacoes.assinantes.map((assinante, index) => (
                            <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">Nome</p>
                                  <p className="font-semibold text-gray-900">{assinante.nome}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">CPF</p>
                                  <p className="font-semibold text-gray-900">{assinante.cpf}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">Email</p>
                                  <p className="font-semibold text-gray-900">{assinante.email}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">Data/Hora da Assinatura</p>
                                  <p className="font-semibold text-gray-900">
                                    {new Date(assinante.dataAssinatura).toLocaleString('pt-BR')}
                                  </p>
                                </div>
                                {assinante.local && (
                                  <div>
                                    <p className="text-xs text-gray-500 mb-1">Local</p>
                                    <p className="font-semibold text-gray-900">{assinante.local}</p>
                                  </div>
                                )}
                              </div>
                              <div className="mt-3 pt-3 border-t border-gray-200">
                                <p className="text-xs text-gray-500 mb-1">Hash de Autenticidade</p>
                                <p className="font-mono text-xs text-gray-700 break-all bg-white p-2 rounded border">
                                  {assinante.hashAssinatura}
                                </p>
                                {assinante.ipAddress && (
                                  <div className="mt-2">
                                    <p className="text-xs text-gray-500 mb-1">IP: {assinante.ipAddress}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      {/* Botão de Download do Certificado */}
                      {resultado.informacoes && (
                        <div className="mt-6 pt-6 border-t border-gray-200">
                          <a
                            href={`/api/documentos/${resultado.informacoes.documento.id}/certificado`}
                            download
                            className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Baixar Certificado de Autenticidade
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-3">
                <div className="bg-red-600 rounded-full p-2">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-red-900">
                    Assinatura Não Encontrada
                  </h2>
                  <p className="text-sm text-red-700 mt-1">
                    {resultado.message || 'O hash ou código fornecido não foi encontrado no sistema'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Informações sobre o sistema */}
        <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mt-6">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="font-bold text-blue-900 mb-2">Como funciona a verificação?</h3>
              <p className="text-sm text-blue-800 mb-3">
                Cada assinatura digital possui um <strong>hash único</strong> gerado automaticamente que combina:
              </p>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>Conteúdo do documento PDF original</li>
                <li>Imagem da assinatura do assinante</li>
                <li>Dados pessoais (nome, CPF, email)</li>
                <li>Timestamp exato da assinatura</li>
              </ul>
              <p className="text-sm text-blue-800 mt-3">
                Este hash é registrado no banco de dados no momento da assinatura, junto com informações de auditoria 
                (IP, navegador, data/hora), garantindo <strong>prova legal e irrefutável</strong> de que a pessoa assinou o documento.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function VerificarAutenticidadePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <VerificarAutenticidadeContent />
    </Suspense>
  )
}

