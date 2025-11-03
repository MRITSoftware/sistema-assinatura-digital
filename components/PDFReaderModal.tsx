'use client'

import { useState, useEffect, useRef } from 'react'
import { PDFDocument } from 'pdf-lib'

interface PDFReaderModalProps {
  pdfFile: File | null
  pdfUrl: string
  isOpen: boolean
  onClose: () => void
  onPositionClick: (x: number, y: number, page: number) => void
}

export default function PDFReaderModal({
  pdfFile,
  pdfUrl,
  isOpen,
  onClose,
  onPositionClick
}: PDFReaderModalProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [clickMode, setClickMode] = useState(false)
  const [containerRef, setContainerRef] = useState<HTMLDivElement | null>(null)
  const [lastPdfFileRef, setLastPdfFileRef] = useState<File | null>(null)
  
  // Usar ref para garantir que temos o valor mais atualizado no momento do clique
  const currentPageRef = useRef(0)
  
  // Atualizar o ref sempre que currentPage mudar
  useEffect(() => {
    currentPageRef.current = currentPage
    console.log('currentPageRef atualizado:', currentPage)
  }, [currentPage])

  useEffect(() => {
    const loadPDFInfo = async () => {
      if (!pdfFile) return
      
      // Verificar se é um novo arquivo
      const isNewFile = pdfFile !== lastPdfFileRef
      if (isNewFile) {
        console.log('Novo PDF detectado - resetando para página 1')
        setCurrentPage(0)
        setLastPdfFileRef(pdfFile)
      }
      
      try {
        setLoading(true)
        const arrayBuffer = await pdfFile.arrayBuffer()
        const pdfDoc = await PDFDocument.load(arrayBuffer)
        const pages = pdfDoc.getPages()
        const newTotalPages = pages.length
        setTotalPages(newTotalPages)
        
        // Ajustar currentPage se estiver fora dos limites (apenas se não for novo arquivo)
        if (!isNewFile && currentPage >= newTotalPages) {
          console.log(`Ajustando página ${currentPage + 1} para última página ${newTotalPages}`)
          setCurrentPage(newTotalPages - 1)
        }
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
  
  // Log sempre que currentPage mudar
  useEffect(() => {
    if (isOpen) {
      console.log('Página atual mudou:', {
        currentPage,
        pageNumber: currentPage + 1,
        totalPages
      })
    }
  }, [currentPage, totalPages, isOpen])

  const goToPreviousPage = () => {
    if (currentPage > 0) {
      const newPage = currentPage - 1
      console.log(`Navegando: Página ${currentPage + 1} → ${newPage + 1}`)
      setCurrentPage(newPage)
      currentPageRef.current = newPage // Atualizar ref imediatamente
    }
  }

  const goToNextPage = () => {
    if (currentPage < totalPages - 1) {
      const newPage = currentPage + 1
      console.log(`Navegando: Página ${currentPage + 1} → ${newPage + 1}`)
      setCurrentPage(newPage)
      currentPageRef.current = newPage // Atualizar ref imediatamente
    }
  }

  const goToPage = (page: number) => {
    if (page >= 0 && page < totalPages) {
      console.log(`Navegando diretamente para página: ${page + 1} (índice ${page})`)
      setCurrentPage(page)
      currentPageRef.current = page // Atualizar ref imediatamente
    } else {
      console.warn(`Tentativa de navegar para página inválida: ${page}`)
    }
  }

  const handlePDFClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!clickMode || !containerRef) return

    event.stopPropagation()
    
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

    // IMPORTANTE: Usar o ref para garantir que temos o valor MAIS ATUALIZADO
    // Isso evita problemas de closure/escopo
    let pageToUse = currentPageRef.current
    
    console.log('=== ANTES DE VALIDAR ===', {
      currentPageState: currentPage,
      currentPageRef: currentPageRef.current,
      pageToUse,
      totalPages
    })
    
    // Garantir que está dentro dos limites
    if (pageToUse < 0) {
      console.warn(`Página negativa detectada: ${pageToUse}, ajustando para 0`)
      pageToUse = 0
    } else if (pageToUse >= totalPages) {
      console.warn(`Página ${pageToUse + 1} fora dos limites (max: ${totalPages}), ajustando para ${totalPages}`)
      pageToUse = totalPages - 1
    }
    
    // Log detalhado para debug
    console.log('=== CLIQUE NO PDF ===', {
      currentPageState: currentPage,
      currentPageRef: currentPageRef.current,
      pageToUse,
      pageNumber: pageToUse + 1,
      totalPages,
      clickPosition: { x: Math.round(pdfX), y: Math.round(pdfY) },
      iframeSrc: `#page=${currentPageRef.current + 1}`,
      valid: pageToUse >= 0 && pageToUse < totalPages,
      warning: pageToUse !== currentPageRef.current ? `Ajuste aplicado: ${currentPageRef.current} → ${pageToUse}` : null
    })
    
    // Chamar callback com a posição e página atual (garantida válida)
    onPositionClick(pdfX, pdfY, pageToUse)
    
    // Fechar o modal e desativar o modo de clique
    setClickMode(false)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-indigo-600 to-blue-600">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-bold text-white">
                📄 Visualizar PDF
              </h2>
              {!loading && (
                <span className="text-sm text-indigo-100 bg-white/20 px-3 py-1 rounded-full">
                  {totalPages} página{totalPages !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 rounded-full p-2 text-2xl transition-colors"
            >
              ×
            </button>
          </div>
          <p className="text-indigo-100 mt-2 text-sm">
            Visualize o documento e escolha onde deseja assinar
          </p>
        </div>

        {/* Controles de Navegação */}
        {!loading && (
          <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  goToPreviousPage()
                }}
                disabled={currentPage === 0}
                className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                  currentPage === 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md hover:shadow-lg'
                }`}
              >
                ← Anterior
              </button>
              
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600 font-medium">Página</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={currentPage + 1}
                  onChange={(e) => {
                    const pageNum = parseInt(e.target.value)
                    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
                      const page = pageNum - 1
                      console.log(`Input: Navegando para página ${pageNum} (índice ${page})`)
                      setCurrentPage(page)
                      currentPageRef.current = page // Atualizar ref imediatamente
                    } else if (e.target.value === '') {
                      // Permitir campo vazio temporariamente
                      return
                    }
                  }}
                  onBlur={(e) => {
                    // Se o campo estiver vazio ou inválido, restaurar o valor atual
                    const pageNum = parseInt(e.target.value)
                    if (isNaN(pageNum) || pageNum < 1 || pageNum > totalPages) {
                      e.target.value = String(currentPage + 1)
                    }
                  }}
                  className="w-16 px-2 py-1 text-center border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                />
                <span className="text-sm text-gray-600 font-medium">de {totalPages}</span>
                {clickMode && (
                  <span className="text-xs bg-red-600 text-white px-2 py-1 rounded font-semibold">
                    Página {currentPage + 1} selecionada
                  </span>
                )}
              </div>
              
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  goToNextPage()
                }}
                disabled={currentPage >= totalPages - 1}
                className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                  currentPage >= totalPages - 1
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md hover:shadow-lg'
                }`}
              >
                Próxima →
              </button>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation()
                const newClickMode = !clickMode
                setClickMode(newClickMode)
                if (newClickMode) {
                  console.log('Modo de seleção ATIVADO - Página atual:', currentPage + 1)
                  console.log('⚠️ IMPORTANTE: Você não poderá navegar entre páginas enquanto a seleção estiver ativa')
                  console.log('⚠️ Use os botões acima para navegar ANTES de ativar a seleção')
                } else {
                  console.log('Modo de seleção DESATIVADO - Navegação liberada')
                }
              }}
              className={`px-6 py-3 rounded-lg font-bold text-lg transition-all shadow-md hover:shadow-lg flex items-center gap-2 ${
                clickMode
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {clickMode ? '❌ Cancelar Seleção' : '✏️ Ativar Seleção de Posição'}
            </button>
          </div>
        )}

        {/* Área do PDF */}
        <div className="flex-1 overflow-hidden p-6 bg-gray-100">
          {loading ? (
            <div className="w-full h-[600px] flex items-center justify-center bg-white rounded-lg">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Carregando PDF...</p>
              </div>
            </div>
          ) : (
            <div 
              ref={(el) => setContainerRef(el)}
              className={`bg-white rounded-lg shadow-lg p-4 relative ${
                clickMode ? '' : ''
              }`}
            >
              <iframe
                key={`pdf-${currentPage}`} // Force re-render when page changes
                src={`${pdfUrl}#page=${currentPage + 1}&toolbar=0&navpanes=0&scrollbar=0`}
                className="w-full h-[600px] border border-gray-300 rounded-lg"
                title="PDF Viewer"
                onLoad={() => {
                  console.log('Iframe carregado - página:', currentPage + 1)
                }}
                style={{
                  pointerEvents: clickMode ? 'none' : 'auto',
                  overflow: 'hidden'
                }}
                scrolling="no"
              />
              {clickMode && (
                <>
                  {/* Overlay que captura cliques apenas quando em modo de seleção */}
                  <div 
                    className="absolute inset-0 cursor-crosshair z-10"
                    onClick={handlePDFClick}
                    style={{
                      pointerEvents: 'auto'
                    }}
                  />
                  <div className="absolute top-4 left-4 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg z-20 pointer-events-none">
                    <p className="font-bold">Modo de Seleção ATIVO</p>
                    <p className="text-xs mt-1">Página atual: {currentPage + 1}</p>
                    <p className="text-xs mt-1">Clique no PDF para marcar a posição</p>
                    <p className="text-xs mt-1">Use os botões acima para navegar</p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Rodapé com informações */}
        {!loading && (
          <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center text-sm text-gray-600">
            <div>
              <strong>Arquivo:</strong> {pdfFile?.name || 'Documento PDF'}
            </div>
            <div>
              Visualizando página <strong>{currentPage + 1}</strong> de <strong>{totalPages}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

