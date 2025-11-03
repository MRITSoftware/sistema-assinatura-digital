'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import PDFUploader from '@/components/PDFUploader'
import { notify } from '@/components/Notification'

export default function DocumentosPage() {
  const router = useRouter()
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileUpload = (file: File) => {
    setPdfFile(file)
    const url = URL.createObjectURL(file)
    setPdfUrl(url)
  }

  const handleContinue = () => {
    if (!pdfFile) {
      notify.warning('Por favor, selecione um documento para assinar')
      return
    }

    // Salvar o arquivo temporariamente no localStorage para passar para a próxima página
    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      sessionStorage.setItem('pdfToSign', base64)
      sessionStorage.setItem('pdfFileName', pdfFile.name)
      router.push('/assinatura')
    }
    reader.readAsDataURL(pdfFile)
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-100">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Escolher Documento para Assinar
            </h1>
            <p className="text-gray-600">
              Selecione o documento PDF que deseja assinar digitalmente
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Documento PDF
              </label>
              <PDFUploader onFileUpload={handleFileUpload} />
              {pdfFile && (
                <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-800 font-semibold mb-1">
                    ✓ Documento selecionado
                  </p>
                  <p className="text-xs text-green-700">{pdfFile.name}</p>
                  <p className="text-xs text-green-600 mt-1">
                    Tamanho: {(pdfFile.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              )}
            </div>

            {pdfUrl && (
              <div className="border border-gray-300 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-700 mb-3">
                  Pré-visualização
                </h3>
                <iframe
                  src={pdfUrl}
                  className="w-full h-96 border border-gray-300 rounded-lg"
                  title="PDF Preview"
                />
              </div>
            )}

            <div className="flex justify-end gap-4">
              <button
                onClick={() => router.back()}
                className="px-6 py-3 bg-gray-500 text-white rounded-xl font-semibold hover:bg-gray-600 transition-all duration-200 shadow-md hover:shadow-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleContinue}
                disabled={!pdfFile || loading}
                className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md"
              >
                {loading ? 'Carregando...' : 'Continuar para Assinatura →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
