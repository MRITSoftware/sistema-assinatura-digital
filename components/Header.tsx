'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface HeaderProps {
  showBackButton?: boolean
  title?: string
}

export default function Header({ showBackButton = false, title }: HeaderProps) {
  const router = useRouter()

  return (
    <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-4">
            {showBackButton && (
              <button
                onClick={() => router.back()}
                className="text-gray-600 hover:text-gray-900 font-medium transition-colors flex items-center gap-2 px-3 py-2 rounded-md hover:bg-gray-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Voltar
              </button>
            )}
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="bg-gray-900 text-white px-4 py-2 rounded-lg font-bold text-sm tracking-wide">
                eSign
              </div>
              {title && (
                <span className="text-gray-700 font-medium text-base hidden sm:block">{title}</span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
