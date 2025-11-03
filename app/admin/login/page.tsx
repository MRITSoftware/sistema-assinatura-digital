'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLoginPage() {
  const router = useRouter()
  const [cpf, setCpf] = useState('449.669.918-46')
  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [definirSenha, setDefinirSenha] = useState(false)
  const [erro, setErro] = useState('')

  const formatarCPF = (valor: string) => {
    const cpfLimpo = valor.replace(/\D/g, '')
    if (cpfLimpo.length <= 11) {
      return cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    }
    return valor
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    setLoading(true)

    try {
      if (definirSenha) {
        // Primeiro login - definir senha
        if (!senha || senha.length < 6) {
          setErro('A senha deve ter pelo menos 6 caracteres')
          setLoading(false)
          return
        }

        if (senha !== confirmarSenha) {
          setErro('As senhas não coincidem')
          setLoading(false)
          return
        }

        // Definir senha
        const response = await fetch('/api/admin/definir-senha', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ senha, cpf: '44966991846' })
        })

        const data = await response.json()

        if (data.success) {
          router.push('/admin/dashboard')
          router.refresh()
        } else {
          setErro(data.message || 'Erro ao definir senha')
        }
      } else {
        // Login normal - tentar primeiro sem senha para verificar se precisa definir
        const cpfLimpo = cpf.replace(/\D/g, '')
        
        // Primeiro verificar se precisa definir senha
        const responseCheck = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ cpf: cpfLimpo, senha: '' })
        })

        const dataCheck = await responseCheck.json()

        if (dataCheck.precisaDefinirSenha) {
          // Precisa definir senha - primeiro login
          setDefinirSenha(true)
          setLoading(false)
          return
        }

        // Se não precisa definir senha, fazer login normal
        if (!senha) {
          setErro('Digite sua senha')
          setLoading(false)
          return
        }

        const response = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ cpf: cpfLimpo, senha })
        })

        const data = await response.json()

        if (data.success) {
          router.push('/admin/dashboard')
          router.refresh()
        } else {
          setErro(data.message || 'Erro ao fazer login')
        }
      }
    } catch (error) {
      console.error('Erro ao fazer login:', error)
      setErro('Erro ao fazer login. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-200">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            {definirSenha ? 'Definir Senha' : 'Login Administrativo'}
          </h1>
          <p className="text-gray-600">
            {definirSenha 
              ? 'Este é o primeiro acesso. Defina uma senha para o administrador.'
              : 'Acesse o painel administrativo'
            }
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {!definirSenha && (
            <div>
              <label htmlFor="cpf" className="block text-sm font-medium text-gray-700 mb-2">
                CPF do Administrador
              </label>
              <input
                type="text"
                id="cpf"
                value={cpf}
                onChange={(e) => setCpf(formatarCPF(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-medium placeholder:text-gray-400"
                placeholder="000.000.000-00"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="senha" className="block text-sm font-medium text-gray-700 mb-2">
              {definirSenha ? 'Nova Senha' : 'Senha'}
            </label>
            <input
              type="password"
              id="senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                placeholder={definirSenha ? 'Mínimo 6 caracteres' : 'Digite sua senha'}
              required
              minLength={definirSenha ? 6 : undefined}
            />
          </div>

          {definirSenha && (
            <div>
              <label htmlFor="confirmarSenha" className="block text-sm font-medium text-gray-700 mb-2">
                Confirmar Senha
              </label>
              <input
                type="password"
                id="confirmarSenha"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-white font-semibold placeholder:text-gray-400"
                placeholder="Confirme sua senha"
                required
                minLength={6}
              />
            </div>
          )}

          {erro && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
              {erro}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 text-white py-3 px-6 rounded-xl hover:bg-indigo-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Processando...' : (definirSenha ? 'Definir Senha' : 'Entrar')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => router.push('/')}
            className="text-sm text-gray-600 hover:text-gray-800"
          >
            ← Voltar ao sistema
          </button>
        </div>
      </div>
    </div>
  )
}

