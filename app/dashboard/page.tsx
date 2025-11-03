'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { notify } from '@/components/Notification'

interface DocumentoAssinado {
  id: number
  nomeArquivo: string
  totalAssinantes: number
  assinaturasCompletas: number
  status: 'completo' | 'parcial' | 'pendente'
  criadoEm: string
  concluido: boolean
  dataExpiracao?: string
  diasRestantes?: number | null
  expirado?: boolean
  hashesAssinaturas?: string[] // Hashes de autenticidade das assinaturas
}

interface Cliente {
  id: number
  nome?: string
  email?: string
  cpf: string
  creditos_assinatura?: number
  ilimitado?: boolean
  is_admin?: boolean
}

export default function DashboardPage() {
  const router = useRouter()
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAdminModal, setShowAdminModal] = useState(false)
  const [senhaAdmin, setSenhaAdmin] = useState('')
  const [loadingSenha, setLoadingSenha] = useState(false)
  const [erroSenha, setErroSenha] = useState('')

  useEffect(() => {
    fetchCliente()
  }, [])

  const fetchCliente = async () => {
    try {
      const response = await fetch('/api/clientes/me')
      if (response.ok) {
        const data = await response.json()
        setCliente(data.cliente)
      } else {
        router.push('/login')
      }
    } catch (error) {
      console.error('Erro ao buscar cliente:', error)
      router.push('/login')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/login')
      router.refresh()
    } catch (error) {
      console.error('Erro ao fazer logout:', error)
    }
  }

  const handleAbrirAdminModal = () => {
    setShowAdminModal(true)
    setSenhaAdmin('')
    setErroSenha('')
  }

  const handleFecharAdminModal = () => {
    setShowAdminModal(false)
    setSenhaAdmin('')
    setErroSenha('')
  }

  const handleLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingSenha(true)
    setErroSenha('')

    try {
      const cpfLimpo = cliente?.cpf.replace(/\D/g, '') || ''
      
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          cpf: cpfLimpo,
          senha: senhaAdmin
        })
      })

      const data = await response.json()

      if (data.success) {
        // Redirecionar para o painel admin
        router.push('/admin/dashboard')
      } else {
        setErroSenha(data.message || 'Senha incorreta')
      }
    } catch (error) {
      console.error('Erro ao fazer login admin:', error)
      setErroSenha('Erro ao validar senha. Tente novamente.')
    } finally {
      setLoadingSenha(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  if (!cliente) {
    return null
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10">
        {/* Header */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 mb-6 sm:mb-8 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-1 truncate">
                Bem-vindo{cliente.nome ? `, ${cliente.nome}` : ''}
              </h1>
              {cliente.email && <p className="text-gray-500 text-xs sm:text-sm truncate">{cliente.email}</p>}
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
              {cliente.is_admin && (
                <button
                  onClick={handleAbrirAdminModal}
                  className="px-3 sm:px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors text-xs sm:text-sm font-medium flex items-center gap-2 flex-1 sm:flex-initial justify-center"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span className="hidden sm:inline">Painel Admin</span>
                  <span className="sm:hidden">Admin</span>
                </button>
              )}
              <button
                onClick={handleLogout}
                className="px-3 sm:px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors text-xs sm:text-sm font-medium flex-1 sm:flex-initial"
              >
                Sair
              </button>
            </div>
          </div>
        </div>

        {/* Card de Créditos */}
        {(cliente.creditos_assinatura !== undefined || cliente.ilimitado) && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8 shadow-sm">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 text-sm font-medium mb-1">
                  {cliente.ilimitado ? 'Status' : 'Créditos Disponíveis'}
                </p>
                <p className="text-3xl font-semibold text-gray-900">
                  {cliente.ilimitado ? 'Ilimitado' : cliente.creditos_assinatura || 0}
                </p>
              </div>
              {!cliente.ilimitado && (cliente.creditos_assinatura || 0) === 0 && (
                <Link
                  href="/comprar-creditos"
                  className="bg-gray-900 text-white px-5 py-2.5 rounded-md font-medium hover:bg-gray-800 transition-colors text-sm"
                >
                  Comprar Créditos
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Card de Tutorial */}
        <GuiaUso />

        {/* Card de Ações */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Link
            href="/documentos"
            className="bg-white rounded-lg border border-gray-200 p-6 hover:border-gray-300 transition-all cursor-pointer shadow-sm hover:shadow-md group"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center group-hover:bg-gray-200 transition-colors">
                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">
                  Assinar Documento
                </h2>
                <p className="text-gray-500 text-sm">
                  Escolha um documento para assinar digitalmente
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/comprar-creditos"
            className="bg-white rounded-lg border border-gray-200 p-6 hover:border-gray-300 transition-all cursor-pointer shadow-sm hover:shadow-md group"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center group-hover:bg-gray-200 transition-colors">
                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">
                  Comprar Créditos
                </h2>
                <p className="text-gray-500 text-sm">
                  Adquira mais créditos para assinar documentos
                </p>
              </div>
            </div>
          </Link>
        </div>

        {/* Documentos Assinados */}
        <DocumentosAssinados />

        {/* Informações do Cliente */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Informações da Conta
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-gray-500 mb-1.5 uppercase tracking-wide font-medium">Nome</p>
              <p className="text-sm font-medium text-gray-900">{cliente.nome || 'Não informado'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1.5 uppercase tracking-wide font-medium">Email</p>
              <p className="text-sm font-medium text-gray-900">{cliente.email || 'Não informado'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1.5 uppercase tracking-wide font-medium">CPF</p>
              <p className="text-sm font-medium text-gray-900">{cliente.cpf}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Senha Admin */}
      {showAdminModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                Acesso ao Painel Admin
              </h2>
              <button
                onClick={handleFecharAdminModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <p className="text-sm text-gray-600 mb-6">
              Digite sua senha de administrador para acessar o painel administrativo.
            </p>

            <form onSubmit={handleLoginAdmin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Senha do Administrador
                </label>
                <input
                  type="password"
                  value={senhaAdmin}
                  onChange={(e) => {
                    setSenhaAdmin(e.target.value)
                    setErroSenha('')
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-900 bg-white"
                  placeholder="Digite sua senha"
                  autoFocus
                  required
                />
                {erroSenha && (
                  <p className="mt-2 text-sm text-red-600">{erroSenha}</p>
                )}
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={handleFecharAdminModal}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
                  disabled={loadingSenha}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={loadingSenha || !senhaAdmin}
                >
                  {loadingSenha ? 'Validando...' : 'Acessar Painel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function DocumentosAssinados() {
  const [documentos, setDocumentos] = useState<DocumentoAssinado[]>([])
  const [documentosFiltrados, setDocumentosFiltrados] = useState<DocumentoAssinado[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'completo' | 'parcial' | 'pendente' | 'expirado'>('todos')

  useEffect(() => {
    fetchDocumentosAssinados()
  }, [])

  useEffect(() => {
    filtrarDocumentos()
  }, [documentos, busca, filtroStatus])

  const filtrarDocumentos = () => {
    let filtrados = [...documentos]

    // Filtrar por busca (nome do arquivo)
    if (busca.trim()) {
      filtrados = filtrados.filter(doc =>
        doc.nomeArquivo.toLowerCase().includes(busca.toLowerCase().trim())
      )
    }

    // Filtrar por status
    if (filtroStatus !== 'todos') {
      if (filtroStatus === 'expirado') {
        filtrados = filtrados.filter(doc => doc.expirado)
      } else {
        filtrados = filtrados.filter(doc => doc.status === filtroStatus && !doc.expirado)
      }
    }

    setDocumentosFiltrados(filtrados)
  }

  const fetchDocumentosAssinados = async () => {
    try {
      const response = await fetch('/api/documentos/assinados')
      if (response.ok) {
        const data = await response.json()
        const docs = data.documentos || []
        setDocumentos(docs)
        setDocumentosFiltrados(docs) // Inicializar com todos os documentos
      }
    } catch (error) {
      console.error('Erro ao buscar documentos assinados:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (documentoId: number) => {
    try {
      const response = await fetch(`/api/documentos/${documentoId}/download`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `documento_${documentoId}_assinado.pdf`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        notify.error('Erro ao baixar documento')
      }
    } catch (error) {
      console.error('Erro ao baixar documento:', error)
      notify.error('Erro ao baixar documento')
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 shadow-sm">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-gray-300 border-t-gray-900"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 shadow-sm">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">
          Documentos Assinados {documentosFiltrados.length !== documentos.length && `(${documentosFiltrados.length} de ${documentos.length})`}
        </h2>
        
        {/* Barra de busca e filtros */}
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          {/* Busca */}
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome do arquivo..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-gray-900 text-sm"
            />
          </div>

          {/* Filtro de Status */}
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value as typeof filtroStatus)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-gray-900 text-sm font-medium"
          >
            <option value="todos">Todos</option>
            <option value="completo">Completos</option>
            <option value="parcial">Em Andamento</option>
            <option value="pendente">Pendentes</option>
            <option value="expirado">Expirados</option>
          </select>
        </div>
      </div>

      {/* Aviso sobre expiração */}
      <div className="bg-amber-50 border border-amber-200 rounded-md p-4 mb-6">
        <div className="flex items-start gap-3">
          <svg className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <div>
            <p className="text-sm text-amber-900 font-medium mb-1">
              Documentos disponíveis por 30 dias
            </p>
            <p className="text-xs text-amber-800">
              Após a conclusão de todas as assinaturas, os documentos ficam disponíveis por 30 dias e depois são excluídos automaticamente. Faça o download antes do prazo.
            </p>
          </div>
        </div>
      </div>

      {documentosFiltrados.length === 0 && documentos.length > 0 ? (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <p className="mt-4 text-sm text-gray-500">Nenhum documento encontrado</p>
          <p className="mt-1 text-xs text-gray-400">Tente ajustar os filtros de busca</p>
          <button
            onClick={() => {
              setBusca('')
              setFiltroStatus('todos')
            }}
            className="mt-4 text-sm text-gray-600 hover:text-gray-900 underline"
          >
            Limpar filtros
          </button>
        </div>
      ) : documentos.length === 0 ? (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="mt-4 text-sm text-gray-500">Nenhum documento assinado ainda</p>
          <p className="mt-1 text-xs text-gray-400">Comece assinando um documento para visualizá-lo aqui</p>
        </div>
      ) : (
        <div className="space-y-3">
          {documentosFiltrados.map((doc) => {
            const mostrarAvisoExpiracao = doc.concluido && doc.diasRestantes !== null && doc.diasRestantes !== undefined
            
            return (
              <div
                key={doc.id}
                className={`border rounded-lg p-4 transition-all ${
                  doc.expirado 
                    ? 'border-red-200 bg-red-50/50' 
                    : mostrarAvisoExpiracao && doc.diasRestantes! <= 3
                    ? 'border-amber-200 bg-amber-50/50'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-medium text-gray-900 text-sm truncate">
                        {doc.nomeArquivo}
                      </h3>
                      {doc.expirado && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded flex-shrink-0">
                          EXPIRADO
                        </span>
                      )}
                      {mostrarAvisoExpiracao && !doc.expirado && doc.diasRestantes! <= 3 && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded flex-shrink-0">
                          Expira em {doc.diasRestantes} {doc.diasRestantes === 1 ? 'dia' : 'dias'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
                      <span>
                        Status: <span className={`font-medium ${
                          doc.status === 'completo' ? 'text-green-700' :
                          doc.status === 'parcial' ? 'text-amber-700' :
                          'text-gray-500'
                        }`}>
                          {doc.status === 'completo' ? 'Completo' :
                           doc.status === 'parcial' ? 'Em Andamento' :
                           'Pendente'}
                        </span>
                      </span>
                      <span>
                        Assinaturas: <span className="font-medium text-gray-700">{doc.assinaturasCompletas}/{doc.totalAssinantes}</span>
                      </span>
                      {mostrarAvisoExpiracao && (
                        <span>
                          Dias restantes: <span className={`font-medium ${
                            doc.expirado ? 'text-red-700' :
                            doc.diasRestantes! <= 2 ? 'text-amber-700' :
                            'text-blue-700'
                          }`}>
                            {doc.expirado ? 'Expirado' : `${doc.diasRestantes} ${doc.diasRestantes === 1 ? 'dia' : 'dias'}`}
                          </span>
                        </span>
                      )}
                      <span>
                        {new Date(doc.criadoEm).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {doc.concluido && !doc.expirado && (
                      <>
                        <button
                          onClick={() => handleDownload(doc.id)}
                          className="px-3 py-1.5 bg-gray-900 text-white rounded-md hover:bg-gray-800 transition-colors text-xs font-medium whitespace-nowrap flex-shrink-0 flex items-center gap-1"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          PDF
                        </button>
                        <a
                          href={`/api/documentos/${doc.id}/certificado`}
                          download
                          className="px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs font-medium whitespace-nowrap flex-shrink-0 flex items-center gap-1"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          Certificado
                        </a>
                      </>
                    )}
                    {doc.hashesAssinaturas && doc.hashesAssinaturas.length > 0 && (
                      <Link
                        href={`/verificar-autenticidade?codigo=${doc.id}`}
                        className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-xs font-medium whitespace-nowrap flex-shrink-0 flex items-center gap-1"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        Verificar
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function GuiaUso() {
  const [mostrarGuia, setMostrarGuia] = useState(false)

  return (
    <>
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-8 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-start gap-4 flex-1">
            <div className="bg-blue-600 rounded-full p-3 flex-shrink-0">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Novo no eSign?
              </h3>
              <p className="text-sm text-gray-700 mb-4">
                Aprenda como usar o sistema de assinatura digital em poucos passos simples.
              </p>
              <button
                onClick={() => setMostrarGuia(!mostrarGuia)}
                className="text-sm font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-2 transition-colors"
              >
                {mostrarGuia ? 'Ocultar guia' : 'Ver guia de uso'}
                <svg className={`w-4 h-4 transition-transform ${mostrarGuia ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {mostrarGuia && (
        <div className="bg-white border-2 border-blue-200 rounded-xl p-6 mb-8 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            Guia de Uso - eSign
          </h3>

          <div className="space-y-6">
            {/* Passo 1 */}
            <div className="border-l-4 border-blue-600 pl-4">
              <div className="flex items-start gap-3">
                <div className="bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  1
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 mb-2">Assinar um Documento</h4>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                    <li>Clique em <strong>"Assinar Documento"</strong> acima</li>
                    <li>Selecione ou arraste o arquivo PDF que deseja assinar</li>
                    <li>Crie sua assinatura digital desenhando no campo disponível</li>
                    <li>Escolha o número de assinantes (você sozinho ou múltiplos)</li>
                    <li>Confirme a assinatura</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Passo 2 */}
            <div className="border-l-4 border-indigo-600 pl-4">
              <div className="flex items-start gap-3">
                <div className="bg-indigo-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  2
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 mb-2">Assinaturas Múltiplas</h4>
                  <p className="text-sm text-gray-700 mb-2">
                    Se você escolheu múltiplos assinantes, após assinar:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                    <li>Você receberá um <strong>código de assinatura</strong></li>
                    <li>Compartilhe esse código ou o link gerado com os outros assinantes</li>
                    <li>Cada assinante acessa o link e assina o documento</li>
                    <li>Quando todos assinarem, o documento será finalizado automaticamente</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Passo 3 */}
            <div className="border-l-4 border-green-600 pl-4">
              <div className="flex items-start gap-3">
                <div className="bg-green-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  3
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 mb-2">Comprar Créditos</h4>
                  <p className="text-sm text-gray-700 mb-2">
                    Cada assinatura consome 1 crédito:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                    <li>Clique em <strong>"Comprar Créditos"</strong> acima</li>
                    <li>Escolha a quantidade de créditos desejada</li>
                    <li>Complete o pagamento via Mercado Pago</li>
                    <li>Os créditos serão adicionados automaticamente após aprovação</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Passo 4 */}
            <div className="border-l-4 border-amber-600 pl-4">
              <div className="flex items-start gap-3">
                <div className="bg-amber-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  4
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 mb-2">Visualizar e Baixar Documentos</h4>
                  <p className="text-sm text-gray-700 mb-2">
                    Documentos assinados ficam disponíveis por 30 dias:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                    <li>Acesse a seção <strong>"Documentos Assinados"</strong> abaixo</li>
                    <li>Use a busca para encontrar documentos específicos</li>
                    <li>Use os filtros para organizar por status</li>
                    <li>Clique em <strong>"Download"</strong> para baixar o PDF assinado</li>
                    <li>⚠️ Faça o download antes dos 30 dias, após isso o documento será excluído</li>
                  </ol>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-blue-900 mb-1">💡 Dica Pro</p>
                  <p className="text-xs text-blue-800">
                    Você pode compartilhar o código de assinatura via WhatsApp, email ou qualquer outro meio. 
                    Cada assinante precisa apenas do código para acessar e assinar.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
