import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import Footer from '@/components/Footer'
import NotificationContainer from '@/components/Notification'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'eSign - Assinatura Digital de PDF | MRIT',
  description: 'eSign - Assine documentos PDF de forma segura e digital. Sistema de assinatura digital da MRIT.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.className} flex flex-col min-h-screen antialiased`} style={{ backgroundColor: '#f0f7ff' }}>
        <div className="flex-grow">
          {children}
        </div>
        <Footer />
        <NotificationContainer />
      </body>
    </html>
  )
}
