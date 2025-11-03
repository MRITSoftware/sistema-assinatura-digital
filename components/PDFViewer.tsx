'use client'

import { useEffect, useRef } from 'react'

interface PDFViewerProps {
  pdfUrl: string
  onPositionSelect?: (x: number, y: number, page: number) => void
  selectMode?: boolean
  selectedPosition?: { x: number; y: number; page: number } | null
}

export default function PDFViewer({ 
  pdfUrl, 
  onPositionSelect, 
  selectMode = false,
  selectedPosition = null
}: PDFViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (iframeRef.current && pdfUrl) {
      iframeRef.current.src = pdfUrl
    }
  }, [pdfUrl])

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!selectMode || !onPositionSelect || !containerRef.current) return

    event.stopPropagation()
    const rect = containerRef.current.getBoundingClientRect()
    const clickX = event.clientX - rect.left
    const clickY = event.clientY - rect.top

    // Converter coordenadas do clique para coordenadas do PDF
    // Simplificando: assumir que o iframe mostra o PDF em escala
    // A maioria dos PDFs são A4 (595x842 pontos), mas vamos usar uma abordagem mais simples
    // O iframe do navegador geralmente mostra o PDF em escala para caber na altura
    
    // Calcular posição relativa no container (0 a 1)
    const relativeX = clickX / rect.width
    const relativeY = clickY / rect.height
    
    // Assumir dimensões A4 padrão (595x842 pontos)
    // Em uma implementação futura, poderíamos ler as dimensões reais do PDF
    const pdfWidth = 595
    const pdfHeight = 842
    
    // Converter para coordenadas do PDF
    // Y precisa ser invertido porque PDF usa coordenadas de baixo para cima
    const pdfX = relativeX * pdfWidth
    const pdfY = (1 - relativeY) * pdfHeight

    // Usar a última página (índice -1 significa última página)
    const page = -1

    console.log('Clique capturado:', { clickX, clickY, relativeX, relativeY, pdfX, pdfY })
    onPositionSelect(pdfX, pdfY, page)
  }

  return (
    <div 
      ref={containerRef}
      className="w-full relative"
    >
      <iframe
        ref={iframeRef}
        className={`w-full h-[600px] border border-gray-300 rounded-lg ${
          selectMode ? 'pointer-events-none' : ''
        }`}
        title="Visualizador de PDF"
      />
      {selectMode && (
        <>
          <div
            className="absolute inset-0 cursor-crosshair z-10"
            onClick={handleClick}
            style={{ pointerEvents: 'auto' }}
          />
          <div className="absolute top-2 left-2 bg-blue-600 text-white px-3 py-1 rounded text-sm font-semibold z-20 pointer-events-none">
            Clique no PDF para selecionar a posição da assinatura
          </div>
        </>
      )}
      {selectedPosition && (
        <div
          className="absolute w-4 h-4 bg-red-500 rounded-full border-2 border-white shadow-lg transform -translate-x-2 -translate-y-2 pointer-events-none z-20"
          style={{
            left: `${(selectedPosition.x / 595) * 100}%`,
            top: `${((842 - selectedPosition.y) / 842) * 100}%`,
          }}
          title={`X: ${Math.round(selectedPosition.x)}, Y: ${Math.round(selectedPosition.y)}`}
        />
      )}
    </div>
  )
}
