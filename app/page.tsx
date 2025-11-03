'use client'

import { useEffect } from 'react'

export default function Home() {
  useEffect(() => {
    // Usar window.location para garantir redirecionamento imediato
    window.location.href = '/login'
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
    </div>
  )
}