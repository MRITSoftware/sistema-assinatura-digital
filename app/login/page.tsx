'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginPage() {
  const router = useRouter()
  const [cpf, setCpf] = useState('')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [precisaCadastro, setPrecisaCadastro] = useState(false)

  const formatarCPF = (valor: string) => {
    const cpfLimpo = valor.replace(/\D/g, '')
    if (cpfLimpo.length <= 11) {
      return cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
    }
    return valor
  }

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valor = e.target.value
    const cpfFormatado = formatarCPF(valor)
    setCpf(cpfFormatado)
    // Resetar modo de cadastro quando mudar CPF
    if (precisaCadastro) {
      setPrecisaCadastro(false)
      setNome('')
      setEmail('')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const cpfLimpo = cpf.replace(/\D/g, '')
      
      // Se precisa cadastro mas não tem nome/email, mostrar erro
      if (precisaCadastro && (!nome || !email)) {
        setError('Por favor, preencha nome e email para completar o cadastro')
        setLoading(false)
        return
      }

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Garantir que cookies sejam incluídos
        redirect: 'manual', // Não seguir redirects automaticamente
        body: JSON.stringify({ 
          cpf: cpfLimpo,
          ...(precisaCadastro && { nome, email })
        }),
      })

      console.log('Status da resposta:', response.status)
      console.log('Response type:', response.type)

      // Verificar se houve redirecionamento (status 307/308)
      if (response.status === 307 || response.status === 308 || response.type === 'opaqueredirect') {
        // Redirecionamento do servidor - seguir o redirecionamento
        console.log('Redirecionamento do servidor detectado, indo para dashboard')
        window.location.href = '/dashboard'
        return
      }

      // Se não for redirect, tentar parsear JSON
      try {
        const data = await response.json()
        console.log('Resposta do login:', data)

        if (data.success && data.token) {
          // Login bem-sucedido - redirecionar
          console.log('Login bem-sucedido, redirecionando para dashboard...')
          // Aguardar um pouco para garantir que o cookie seja setado
          await new Promise(resolve => setTimeout(resolve, 200))
          // Usar window.location como garantia para forçar o redirecionamento
          window.location.href = '/dashboard'
        } else if (data.precisaCadastro) {
          // Primeiro acesso - precisa cadastrar nome e email
          setPrecisaCadastro(true)
          setError('Primeiro acesso: informe seu nome e email para completar o cadastro')
          setLoading(false)
        } else {
          setError(data.message || 'Erro ao fazer login')
          setLoading(false)
        }
      } catch (e) {
        // Se não conseguir parsear JSON, pode ser um redirect
        console.log('Erro ao parsear JSON, assumindo redirect:', e)
        window.location.href = '/dashboard'
      }
    } catch (error) {
      console.error('Erro no login:', error)
      setError('Erro ao conectar com o servidor')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center p-4 min-h-[calc(100vh-200px)]">
      <div className="max-w-lg w-full">
        {/* Header com gradiente */}
        <div className="text-center mb-8">
          <div className="inline-block mb-6 transform transition-transform hover:scale-105">
            <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 text-white px-6 py-3 rounded-2xl font-bold text-xl sm:text-2xl tracking-wide shadow-lg">
              eSign
            </div>
            <div className="text-xs text-gray-500 mt-2 font-medium">por MRIT</div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3 bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
            Assinatura Digital
          </h1>
          <p className="text-sm text-gray-600 font-medium">
            {precisaCadastro ? 'Primeiro acesso: complete seu cadastro' : 'Faça login para continuar'}
          </p>
        </div>

        {/* Card principal */}
        <div className="bg-white rounded-2xl border-2 border-gray-100 shadow-xl p-8 sm:p-10 backdrop-blur-sm">
          {/* Seção Informativa */}
          {!precisaCadastro && (
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200/50 rounded-xl p-5 mb-8 text-left shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-0.5">
                  <div className="bg-blue-600 rounded-full p-2">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-blue-900 mb-2">
                    Sobre o eSign
                  </h3>
                  <p className="text-sm text-blue-800 leading-relaxed mb-3">
                    O eSign permite que você assine documentos PDF de forma digital e segura. 
                    Você pode assinar documentos individualmente ou compartilhar códigos para 
                    múltiplos assinantes.
                  </p>
                  <div className="bg-white/80 rounded-lg p-3 border border-blue-200 shadow-sm">
                    <p className="text-sm text-blue-700">
                      <span className="font-bold">🔒 Por que usar CPF?</span><br />
                      <span className="text-xs">Solicitamos apenas seu CPF para garantir a segurança e identificar quem está 
                      assinando os documentos. Seus dados são mantidos em sigilo e usados apenas 
                      para autenticação.</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && !precisaCadastro && (
              <div className="bg-red-50 border-2 border-red-200 text-red-800 px-4 py-3 rounded-xl text-sm font-medium shadow-sm">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {error}
                </div>
              </div>
            )}

            {precisaCadastro && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 text-blue-900 px-5 py-4 rounded-xl mb-6 shadow-sm">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="font-bold mb-1">Primeiro acesso detectado</p>
                    <p className="text-sm text-blue-800">Por favor, informe seu nome e email para completar o cadastro.</p>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="cpf" className="block text-sm font-bold text-gray-800 mb-2">
                CPF <span className="text-xs text-gray-500 font-normal">(apenas para segurança)</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  id="cpf"
                  value={cpf}
                  onChange={handleCpfChange}
                  required
                  maxLength={14}
                  className="w-full pl-12 pr-4 py-3.5 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-gray-900 transition-all text-gray-900 bg-gray-50 font-semibold placeholder:text-gray-400 text-sm hover:border-gray-400"
                  placeholder="000.000.000-00"
                  disabled={loading}
                />
              </div>
              <p className="mt-2 text-xs text-gray-500 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Seus dados são mantidos em segurança e usados apenas para autenticação.
              </p>
            </div>

            {precisaCadastro && (
              <>
                <div>
                  <label htmlFor="nome" className="block text-sm font-bold text-gray-800 mb-2">
                    Nome Completo
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      id="nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3.5 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-gray-50 font-semibold placeholder:text-gray-400 hover:border-gray-400"
                      placeholder="Seu nome completo"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-bold text-gray-800 mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="email"
                      id="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3.5 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-gray-900 bg-gray-50 font-semibold placeholder:text-gray-400 hover:border-gray-400"
                      placeholder="seu@email.com"
                      disabled={loading}
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 text-white py-3.5 rounded-xl font-bold hover:from-gray-800 hover:via-gray-700 hover:to-gray-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:transform-none"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processando...
                </span>
              ) : (
                precisaCadastro ? 'Completar Cadastro' : 'Entrar no Sistema'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}