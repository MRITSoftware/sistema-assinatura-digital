'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { notify } from '@/components/Notification'
import ConfirmModal from '@/components/ConfirmModal'

interface Cliente {
  id: number
  nome?: string
  cpf: string
  email?: string
  creditos_assinatura: number
  ilimitado: boolean
  is_admin: boolean
  created_at: string
}

interface Receitas {
  totalGanho: number
  totalPagamentos: number
  totalCreditosVendidos: number
  pagamentosPendentes: number
  receitasPorMes: Array<{
    mes: string
    total_mes: number
    pagamentos_mes: number
  }>
}

export default function AdminDashboardPage() {
  const router = useRouter()
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [receitas, setReceitas] = useState<Receitas | null>(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [abaAtiva, setAbaAtiva] = useState<'clientes' | 'documentos'>('clientes')
  const [documentos, setDocumentos] = useState<any[]>([])
  const [loadingDocumentos, setLoadingDocumentos] = useState(false)
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null)
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    email: '',
    creditos_assinatura: 1,
    ilimitado: false
  })

  useEffect(() => {
    verificarAdmin()
    carregarClientes()
    carregarReceitas()
    carregarDocumentos()
  }, [])

  useEffect(() => {
    if (abaAtiva === 'documentos') {
      carregarDocumentos()
    }
  }, [abaAtiva])

  const verificarAdmin = async () => {
    try {
      const response = await fetch('/api/admin/clientes')
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          router.push('/admin/login')
        }
      }
    } catch (error) {
      console.error('Erro ao verificar admin:', error)
      router.push('/admin/login')
    }
  }

  const carregarClientes = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/admin/clientes')
      const data = await response.json()

      if (data.success) {
        setClientes(data.clientes || [])
      }
    } catch (error) {
      console.error('Erro ao carregar clientes:', error)
    } finally {
      setLoading(false)
    }
  }

  const carregarReceitas = async () => {
    try {
      const response = await fetch('/api/admin/receitas')
      const data = await response.json()

      if (data.success) {
        setReceitas(data)
      }
    } catch (error) {
      console.error('Erro ao carregar receitas:', error)
    }
  }

  const carregarDocumentos = async () => {
    try {
      setLoadingDocumentos(true)
      const response = await fetch('/api/admin/documentos')
      const data = await response.json()

      if (data.success) {
        setDocumentos(data.documentos || [])
      }
    } catch (error) {
      console.error('Erro ao carregar documentos:', error)
    } finally {
      setLoadingDocumentos(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/admin/login')
    } catch (error) {
      console.error('Erro ao fazer logout:', error)
    }
  }

  const [deletandoId, setDeletandoId] = useState<number | null>(null)
  const [showConfirmDelete, setShowConfirmDelete] = useState(false)
  const [clienteParaDeletar, setClienteParaDeletar] = useState<number | null>(null)

  const handleDeleteClick = (id: number) => {
    setClienteParaDeletar(id)
    setShowConfirmDelete(true)
  }

  const handleDelete = async () => {
    if (!clienteParaDeletar) return

    setDeletandoId(clienteParaDeletar)
    setShowConfirmDelete(false)

    try {
      const response = await fetch(`/api/admin/clientes/${clienteParaDeletar}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()

      if (data.success) {
        notify.success('Cliente deletado com sucesso!')
        carregarClientes()
      } else {
        notify.error('Erro ao deletar cliente: ' + (data.message || ''))
      }
    } catch (error) {
      console.error('Erro ao deletar cliente:', error)
      notify.error('Erro ao deletar cliente')
    } finally {
      setDeletandoId(null)
      setClienteParaDeletar(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      if (editingCliente) {
        // Atualizar cliente
        const response = await fetch(`/api/admin/clientes/${editingCliente.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(formData)
        })

        const data = await response.json()

        if (data.success) {
          notify.success('Cliente atualizado com sucesso!')
          setEditingCliente(null)
          setMostrarFormulario(false)
          resetForm()
          carregarClientes()
        } else {
          notify.error('Erro ao atualizar cliente: ' + (data.message || ''))
        }
      } else {
        // Criar cliente
        const response = await fetch('/api/admin/clientes/criar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(formData)
        })

        const data = await response.json()

        if (data.success) {
          notify.success('Cliente criado com sucesso!')
          setMostrarFormulario(false)
          resetForm()
          carregarClientes()
        } else {
          notify.error('Erro ao criar cliente: ' + (data.message || ''))
        }
      }
    } catch (error) {
      console.error('Erro ao salvar cliente:', error)
      notify.error('Erro ao salvar cliente')
    }
  }

  const resetForm = () => {
    setFormData({
      nome: '',
      cpf: '',
      email: '',
      creditos_assinatura: 1,
      ilimitado: false
    })
  }

  const handleEdit = (cliente: Cliente) => {
    setEditingCliente(cliente)
    setFormData({
      nome: cliente.nome || '',
      cpf: cliente.cpf.replace(/\D/g, ''),
      email: cliente.email || '',
      creditos_assinatura: cliente.creditos_assinatura,
      ilimitado: cliente.ilimitado
    })
    setMostrarFormulario(true)
  }

  const formatarCPF = (valor: string) => {
    const cpfLimpo = valor.replace(/\D/g, '')
    if (cpfLimpo.length <= 11) {
      return cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    }
    return valor
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 mb-6 border border-gray-100">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-2">
                Painel Administrativo
              </h1>
              <p className="text-sm sm:text-base text-gray-600">
                Gerenciamento de clientes e créditos
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => router.push('/dashboard')}
                className="px-4 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-all duration-200 shadow-md hover:shadow-lg font-semibold flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Dashboard
              </button>
              <button
                onClick={() => {
                  setMostrarFormulario(!mostrarFormulario)
                  setEditingCliente(null)
                  resetForm()
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg font-semibold"
              >
                {mostrarFormulario ? 'Cancelar' : '+ Novo Cliente'}
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all duration-200 shadow-md hover:shadow-lg font-semibold"
              >
                Sair
              </button>
            </div>
          </div>
        </div>

        {/* Cards de Receitas */}
        {receitas && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6">
            {/* Total Ganho */}
            <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mb-1">
                    Total Ganho
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-green-600 truncate">
                    R$ {receitas.totalGanho.toFixed(2).replace('.', ',')}
                  </p>
                </div>
                <div className="bg-green-100 rounded-full p-2 sm:p-3 flex-shrink-0 ml-2">
                  <svg className="w-6 h-6 sm:w-8 sm:h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Total de Pagamentos */}
            <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mb-1">
                    Pagamentos Aprovados
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-indigo-600">
                    {receitas.totalPagamentos}
                  </p>
                </div>
                <div className="bg-indigo-100 rounded-full p-2 sm:p-3 flex-shrink-0 ml-2">
                  <svg className="w-6 h-6 sm:w-8 sm:h-8 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Créditos Vendidos */}
            <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mb-1">
                    Créditos Vendidos
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-blue-600">
                    {receitas.totalCreditosVendidos}
                  </p>
                </div>
                <div className="bg-blue-100 rounded-full p-2 sm:p-3 flex-shrink-0 ml-2">
                  <svg className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Pagamentos Pendentes */}
            <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mb-1">
                    Pagamentos Pendentes
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-yellow-600">
                    {receitas.pagamentosPendentes}
                  </p>
                </div>
                <div className="bg-yellow-100 rounded-full p-2 sm:p-3 flex-shrink-0 ml-2">
                  <svg className="w-6 h-6 sm:w-8 sm:h-8 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Formulário de criação/edição */}
        {mostrarFormulario && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-gray-100">
            <h2 className="text-xl font-bold text-gray-800 mb-4">
              {editingCliente ? 'Editar Cliente' : 'Novo Cliente'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome
                  </label>
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    CPF *
                  </label>
                  <input
                    type="text"
                    value={formatarCPF(formData.cpf)}
                    onChange={(e) => setFormData({ ...formData, cpf: e.target.value.replace(/\D/g, '') })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-gray-50 font-semibold"
                    required
                    maxLength={14}
                    disabled={!!editingCliente}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label className="flex items-center space-x-2 mb-2">
                    <input
                      type="checkbox"
                      checked={formData.ilimitado}
                      onChange={(e) => setFormData({ ...formData, ilimitado: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                    />
                    <span className="text-sm font-medium text-gray-700">
                      Créditos Ilimitados
                    </span>
                  </label>
                  {!formData.ilimitado && (
                    <input
                      type="number"
                      value={formData.creditos_assinatura}
                      onChange={(e) => setFormData({ ...formData, creditos_assinatura: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 bg-white font-medium placeholder:text-gray-400"
                      min="0"
                      placeholder="Quantidade de créditos"
                    />
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setMostrarFormulario(false)
                    setEditingCliente(null)
                    resetForm()
                  }}
                  className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold shadow-md hover:shadow-lg"
                >
                  {editingCliente ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Abas de navegação */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 mb-6 overflow-hidden">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setAbaAtiva('clientes')}
              className={`flex-1 px-6 py-4 font-semibold transition-colors ${
                abaAtiva === 'clientes'
                  ? 'bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Clientes ({clientes.length})
            </button>
            <button
              onClick={() => setAbaAtiva('documentos')}
              className={`flex-1 px-6 py-4 font-semibold transition-colors ${
                abaAtiva === 'documentos'
                  ? 'bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Documentos ({documentos.length})
            </button>
          </div>
        </div>

        {/* Conteúdo da aba de Clientes */}
        {abaAtiva === 'clientes' && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-800">
              Clientes ({clientes.length})
            </h2>
          </div>
          
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full min-w-[800px]">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nome
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    CPF
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                    Email
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Créditos
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                    Status
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    Cadastrado em
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-gray-50">
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {cliente.id}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-900 max-w-[150px] truncate">
                      {cliente.nome || '-'}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <span className="hidden sm:inline">{cliente.cpf}</span>
                      <span className="sm:hidden">{cliente.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.***-**')}</span>
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-900 hidden md:table-cell max-w-[200px] truncate">
                      {cliente.email || '-'}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm">
                      {cliente.ilimitado ? (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                          Ilimitado
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-semibold">
                          {cliente.creditos_assinatura}
                        </span>
                      )}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm hidden sm:table-cell">
                      {cliente.is_admin ? (
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-semibold">
                          Admin
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-semibold">
                          Cliente
                        </span>
                      )}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500 hidden lg:table-cell">
                      {new Date(cliente.created_at).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex flex-col sm:flex-row gap-1 sm:gap-2">
                        <button
                          onClick={() => handleEdit(cliente)}
                          className="text-indigo-600 hover:text-indigo-900 font-semibold text-xs sm:text-sm"
                        >
                          Editar
                        </button>
                        {!cliente.is_admin && (
                          <button
                            onClick={() => handleDeleteClick(cliente.id)}
                            className="text-red-600 hover:text-red-900 font-semibold text-xs sm:text-sm"
                            disabled={deletandoId === cliente.id}
                          >
                            {deletandoId === cliente.id ? 'Deletando...' : 'Deletar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Conteúdo da aba de Documentos */}
        {abaAtiva === 'documentos' && (
          <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                Documentos Assinados ({documentos.length})
              </h2>
            </div>
            
            {loadingDocumentos ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              </div>
            ) : documentos.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <p>Nenhum documento encontrado</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="space-y-4 p-6">
                  {documentos.map((doc) => (
                    <div key={doc.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-bold text-gray-900">{doc.nomeDocumento}</h3>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              doc.status === 'completo' ? 'bg-green-100 text-green-700' :
                              doc.status === 'parcial' ? 'bg-amber-100 text-amber-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {doc.status === 'completo' ? 'Completo' :
                               doc.status === 'parcial' ? 'Em Andamento' :
                               'Pendente'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600 mb-3">
                            <div>
                              <span className="font-semibold text-gray-700">Criador:</span> {doc.criador?.nome || doc.criador?.email || '-'}
                            </div>
                            <div>
                              <span className="font-semibold text-gray-700">Código:</span> {doc.codigo || '-'}
                            </div>
                            <div>
                              <span className="font-semibold text-gray-700">Assinaturas:</span> {doc.assinaturasCompletas}/{doc.totalAssinantes}
                            </div>
                            <div>
                              <span className="font-semibold text-gray-700">Criado em:</span> {new Date(doc.criadoEm).toLocaleString('pt-BR')}
                            </div>
                            <div>
                              <span className="font-semibold text-gray-700">ID:</span> {doc.id}
                            </div>
                            {doc.dataExpiracao && (
                              <div>
                                <span className="font-semibold text-gray-700">Expira em:</span> {new Date(doc.dataExpiracao).toLocaleString('pt-BR')}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="ml-4 flex gap-2">
                          <a
                            href={`/api/documentos/${doc.id}/certificado`}
                            download
                            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Certificado
                          </a>
                          <Link
                            href={`/verificar-autenticidade?codigo=${doc.id}`}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            Verificar
                          </Link>
                        </div>
                      </div>

                      {/* Informações de Autenticidade */}
                      {doc.autenticidade && doc.autenticidade.assinantes && doc.autenticidade.assinantes.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            Assinantes ({doc.autenticidade.assinantes.length})
                          </h4>
                          <div className="space-y-3">
                            {doc.autenticidade.assinantes.map((assinante: any, idx: number) => (
                              <div key={idx} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-2">
                                  <div>
                                    <span className="text-xs font-semibold text-gray-500">Nome:</span>
                                    <p className="text-sm text-gray-900 font-medium">{assinante.nome}</p>
                                  </div>
                                  <div>
                                    <span className="text-xs font-semibold text-gray-500">CPF:</span>
                                    <p className="text-sm text-gray-900 font-medium">{assinante.cpf}</p>
                                  </div>
                                  <div>
                                    <span className="text-xs font-semibold text-gray-500">Email:</span>
                                    <p className="text-sm text-gray-900 font-medium">{assinante.email}</p>
                                  </div>
                                  <div>
                                    <span className="text-xs font-semibold text-gray-500">Data/Hora:</span>
                                    <p className="text-sm text-gray-900 font-medium">
                                      {new Date(assinante.dataAssinatura).toLocaleString('pt-BR')}
                                    </p>
                                  </div>
                                  {assinante.local && (
                                    <div>
                                      <span className="text-xs font-semibold text-gray-500">Local:</span>
                                      <p className="text-sm text-gray-900 font-medium">{assinante.local}</p>
                                    </div>
                                  )}
                                </div>
                                <div className="mt-3 pt-3 border-t border-gray-200">
                                  <div className="space-y-1">
                                    <div>
                                      <span className="text-xs font-semibold text-gray-500">Hash de Autenticidade:</span>
                                      <p className="text-xs font-mono text-gray-700 bg-white p-2 rounded border break-all">
                                        {assinante.hashAssinatura}
                                      </p>
                                    </div>
                                    {assinante.ipAddress && (
                                      <p className="text-xs text-gray-600">
                                        <span className="font-semibold">IP:</span> {assinante.ipAddress}
                                      </p>
                                    )}
                                    {assinante.userAgent && (
                                      <p className="text-xs text-gray-600 truncate" title={assinante.userAgent}>
                                        <span className="font-semibold">Navegador:</span> {assinante.userAgent.length > 60 ? `${assinante.userAgent.substring(0, 60)}...` : assinante.userAgent}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Confirmação de Exclusão */}
      <ConfirmModal
        isOpen={showConfirmDelete}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja deletar este cliente? Esta ação não pode ser desfeita."
        confirmText="Deletar"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setShowConfirmDelete(false)
          setClienteParaDeletar(null)
        }}
      />
    </div>
  )
}

