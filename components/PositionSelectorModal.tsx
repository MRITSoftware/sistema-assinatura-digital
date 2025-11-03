'use client'

import { useState, useEffect } from 'react'
import { PDFDocument } from 'pdf-lib'

interface Position {
  x: number
  y: number
  page: number
  id: string
}

interface PositionSelectorModalProps {
  pdfFile: File | null
  pdfUrl: string
  isOpen: boolean
  onClose: () => void
  onConfirm: (positions: { x: number; y: number; page: number }[]) => void
}

export default function PositionSelectorModal({
  pdfFile,
  pdfUrl,
  isOpen,
  onClose,
  onConfirm
}: PositionSelectorModalProps) {
  const [positions, setPositions] = useState<Position[]>([])
  const [selectMode, setSelectMode] = useState(true)
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const [containerRef, setContainerRef] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    const loadPDFInfo = async () => {
      if (!pdfFile) return
      
      try {
        setLoading(true)
        const arrayBuffer = await pdfFile.arrayBuffer()
        const pdfDoc = await PDFDocument.load(arrayBuffer)
        const pages = pdfDoc.getPages()
        setTotalPages(pages.length)
        setCurrentPage(0) // Começar na primeira página
      } catch (error) {
        console.error('Erro ao carregar PDF:', error)
        setTotalPages(1)
      } finally {
        setLoading(false)
      }
    }

    if (isOpen && pdfFile) {
      loadPDFInfo()
    }
  }, [pdfFile, isOpen])

  const goToPreviousPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1)
    }
  }

  const goToNextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1)
    }
  }

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!selectMode || !containerRef) return

    const rect = containerRef.getBoundingClientRect()
    const clickX = event.clientX - rect.left
    const clickY = event.clientY - rect.top

    // Converter coordenadas do clique para coordenadas do PDF
    const relativeX = clickX / rect.width
    const relativeY = clickY / rect.height
    
    // Assumir dimensões A4 padrão (595x842 pontos)
    const pdfWidth = 595
    const pdfHeight = 842
    
    // Converter para coordenadas do PDF (Y invertido)
    const pdfX = relativeX * pdfWidth
    const pdfY = (1 - relativeY) * pdfHeight

    // Adicionar nova posição
    const newPosition: Position = {
      x: pdfX,
      y: pdfY,
      page: currentPage,
      id: Date.now().toString() + Math.random().toString()
    }

    setPositions([...positions, newPosition])
  }

  const handleRemovePosition = (id: string) => {
    setPositions(positions.filter(p => p.id !== id))
  }

  const handleConfirm = () => {
    const positionsToSave = positions.map(p => ({ x: p.x, y: p.y, page: p.page }))
    onConfirm(positionsToSave)
    setPositions([])
    setSelectMode(false)
  }

  const handleCancel = () => {
    setPositions([])
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold text-gray-800">
              Selecionar Posições para Assinatura
            </h2>
            <button
              onClick={handleCancel}
              className="text-gray-500 hover:text-gray-700 text-2xl"
            >
              ×
            </button>
          </div>
          <p className="text-gray-600 mt-2">
            Clique no PDF para marcar onde deseja colocar a assinatura. Você pode marcar várias posições.
          </p>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <div className="mb-4 flex gap-4 items-center flex-wrap">
            <button
              onClick={() => setSelectMode(!selectMode)}
              className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                selectMode
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
              }`}
            >
              {selectMode ? '✓ Modo Seleção Ativo' : 'Ativar Seleção'}
            </button>
            
            {/* Controles de Navegação de Páginas */}
            <div className="flex items-center gap-2">
              <button
                onClick={goToPreviousPage}
                disabled={currentPage === 0 || loading}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  currentPage === 0 || loading
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                ← Anterior
              </button>
              <div className="text-sm text-gray-600 font-semibold px-3">
                Página: {currentPage + 1} / {totalPages}
              </div>
              <button
                onClick={goToNextPage}
                disabled={currentPage >= totalPages - 1 || loading}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  currentPage >= totalPages - 1 || loading
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                Próxima →
              </button>
            </div>

            {positions.length > 0 && (
              <div className="text-sm font-semibold text-blue-600">
                {positions.length} posição(ões) marcada(s)
              </div>
            )}
          </div>

          {loading ? (
            <div className="w-full h-[600px] flex items-center justify-center bg-gray-100 rounded-lg">
              <div className="text-gray-600">Carregando PDF...</div>
            </div>
          ) : (
            <div 
              ref={(el) => setContainerRef(el)}
              className="relative border-2 border-gray-300 rounded-lg bg-gray-100"
              onClick={handleClick}
            >
              <iframe
                src={`${pdfUrl}#page=${currentPage + 1}`}
                className={`w-full h-[600px] rounded-lg ${
                  selectMode ? 'pointer-events-none cursor-crosshair' : ''
                }`}
                title="PDF Viewer"
              />
              {selectMode && (
                <div className="absolute inset-0 cursor-crosshair pointer-events-auto z-10" />
              )}
              {positions.filter(p => p.page === currentPage).map((pos) => (
                <div
                  key={pos.id}
                  className="absolute w-4 h-4 bg-red-500 rounded-full border-2 border-white shadow-lg transform -translate-x-2 -translate-y-2 pointer-events-none z-20"
                  style={{
                    left: `${(pos.x / 595) * 100}%`,
                    top: `${((842 - pos.y) / 842) * 100}%`,
                  }}
                  title={`X: ${Math.round(pos.x)}, Y: ${Math.round(pos.y)}`}
                />
              ))}
            </div>
          )}

          {positions.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold text-gray-700 mb-2">Posições Marcadas:</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {positions.map((pos, index) => (
                  <div
                    key={pos.id}
                    className="flex items-center justify-between bg-gray-50 p-2 rounded"
                  >
                    <span className="text-sm text-gray-700">
                      #{index + 1} - Página {pos.page + 1}: X: {Math.round(pos.x)}, Y: {Math.round(pos.y)}
                    </span>
                    <button
                      onClick={() => handleRemovePosition(pos.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-semibold"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
          <button
            onClick={handleCancel}
            className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-400 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
          >
            Confirmar Posições
          </button>
        </div>
      </div>
    </div>
  )
}

