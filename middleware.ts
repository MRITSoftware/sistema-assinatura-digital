import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'

export function middleware(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value

  // Rotas públicas
  const publicRoutes = ['/login', '/', '/assinar-codigo', '/admin/login']
  const isPublicRoute = publicRoutes.some(route => request.nextUrl.pathname.startsWith(route))

  if (isPublicRoute) {
    return NextResponse.next()
  }

  // Rotas protegidas
  if (!token) {
    // Se for rota admin, redirecionar para login admin
    if (request.nextUrl.pathname.startsWith('/admin')) {
      return NextResponse.redirect(new URL('/admin/login', request.url))
    }
    console.log('Middleware: Token não encontrado para', request.nextUrl.pathname)
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const tokenValido = verificarTokenSemBanco(token)
  
  if (!tokenValido.valid) {
    // Se for rota admin, redirecionar para login admin
    if (request.nextUrl.pathname.startsWith('/admin')) {
      const response = NextResponse.redirect(new URL('/admin/login', request.url))
      response.cookies.delete('auth-token')
      return response
    }
    console.log('Middleware: Token inválido para', request.nextUrl.pathname)
    const response = NextResponse.redirect(new URL('/login', request.url))
    response.cookies.delete('auth-token')
    return response
  }

  // Para rotas admin, a verificação será feita nas APIs específicas
  // O middleware apenas verifica se tem token válido

  console.log('Middleware: Token válido para', request.nextUrl.pathname, 'clienteId:', tokenValido.clienteId)
  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/documentos/:path*', '/assinatura/:path*', '/comprar-creditos/:path*', '/admin/:path*']
}
