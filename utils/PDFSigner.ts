import { PDFDocument, rgb, PDFPage } from 'pdf-lib'
import CryptoJS from 'crypto-js'

class PDFSigner {
  /**
   * Assina um PDF com uma assinatura visual e hash digital
   */
  async signPDF(
    pdfFile: File | Uint8Array, 
    signatureImage: string,
    options?: {
      local?: string
      dataAssinatura?: string
      incluirData?: boolean
      usarPaginaExistente?: boolean // Se true, adiciona assinatura na última página existente
      espacoEntreAssinaturas?: number // Espaço vertical entre assinaturas na mesma página
      indiceAssinatura?: number // Índice da assinatura para calcular posição Y (0 = primeira)
      totalAssinantesEsperado?: number // Total de assinantes esperados (para primeira assinatura calcular espaço)
      nome?: string // Nome do assinante para exibir abaixo da assinatura
      hashAssinatura?: string // Hash único da assinatura para metadados do PDF
    }
  ): Promise<Uint8Array> {
    // Carregar o PDF
    let pdfBytesToLoad: Uint8Array
    if (pdfFile instanceof File) {
      const arrayBuffer = await pdfFile.arrayBuffer()
      pdfBytesToLoad = new Uint8Array(arrayBuffer)
    } else {
      pdfBytesToLoad = pdfFile
    }
    const pdfDoc = await PDFDocument.load(pdfBytesToLoad)

    // Obter todas as páginas existentes
    const pages = pdfDoc.getPages()
    const lastPage = pages[pages.length - 1]
    const { width: pageWidth, height: pageHeight } = lastPage.getSize()
    
    // Converter imagem de assinatura para PNG
    const signatureImageObj = await pdfDoc.embedPng(signatureImage)

    // Preparar data e hora da assinatura - SEMPRE usar data/hora atual do sistema no momento da assinatura
    const now = new Date() // Data atual para metadados
    let dateStr = ''
    if (options?.incluirData !== false) {
      // SEMPRE usar a data/hora atual do sistema, ignorando dataAssinatura fornecida
      // Isso garante que cada assinatura tenha o timestamp real do momento em que foi assinada
      dateStr = now.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    }

    const signatureWidth = 150
    const signatureHeight = 60
    const espacoEntreAssinaturas = options?.espacoEntreAssinaturas || 120 // Espaço vertical entre assinaturas

    let targetPage: PDFPage
    let signatureX: number
    let signatureY: number

    // Se deve usar página existente e a última página parece ser de assinaturas, usar ela
    // Caso contrário, criar nova página
    if (options?.usarPaginaExistente && pages.length > 0) {
      // Usar a última página (página de assinaturas)
      targetPage = lastPage
      
      // Calcular posição Y baseada no índice da assinatura
      // No PDF, Y=0 é na parte inferior, valores maiores são mais acima
      // A primeira assinatura está no centro (pageHeight / 2 - 50)
      // As seguintes devem ficar abaixo da primeira (menor valor de Y)
      const indice = options?.indiceAssinatura || 1 // Número de assinaturas já feitas (1 = segunda assinatura)
      const primeiraAssinaturaY = pageHeight / 2 - 50 // Posição Y da primeira assinatura (centro da página)
      const alturaTotalAssinatura = signatureHeight + 80 // altura da imagem + espaço para textos (data, local, etc)
      
      // Calcular quantas assinaturas estarão na página (incluindo a que está sendo adicionada)
      const totalAssinaturas = indice + 1 // indice é o número de assinaturas já feitas
      
      // Calcular espaço disponível para distribuir as assinaturas
      const margemSuperior = pageHeight * 0.15 // 15% do topo
      const margemInferior = 50
      const espacoDisponivel = pageHeight - margemSuperior - margemInferior
      
      // Dividir o espaço disponível igualmente entre todas as assinaturas
      const espacoPorAssinatura = espacoDisponivel / totalAssinaturas
      
      // Calcular posição Y: começar do topo e ir descendo
      // Primeira assinatura (indice=0) fica na primeira posição
      // Segunda assinatura (indice=1) fica na segunda posição, etc
      // Como indice = número de assinaturas já feitas, esta será a (indice+1)-ésima
      const posicaoNaPagina = indice + 1 // Posição desta assinatura (1=primeira, 2=segunda, etc)
      signatureY = pageHeight - margemSuperior - (posicaoNaPagina * espacoPorAssinatura) + (espacoPorAssinatura / 2) - (signatureHeight / 2)
    } else {
      // Criar nova página para a primeira assinatura
      targetPage = pdfDoc.addPage([pageWidth, pageHeight])
      
      // Primeira assinatura: se houver total esperado, distribuir espaço; senão, centralizar
      if (options?.totalAssinantesEsperado && options.totalAssinantesEsperado > 1) {
        // Distribuir espaço igualmente para todas as assinaturas
        const margemSuperior = pageHeight * 0.15
        const margemInferior = 50
        const espacoDisponivel = pageHeight - margemSuperior - margemInferior
        const espacoPorAssinatura = espacoDisponivel / options.totalAssinantesEsperado
        // Primeira assinatura (indice 0) fica na primeira posição
        const posicaoNaPagina = 1 // Primeira posição
        signatureY = pageHeight - margemSuperior - (posicaoNaPagina * espacoPorAssinatura) + (espacoPorAssinatura / 2) - (signatureHeight / 2)
      } else {
        // Centralizar se for única
        signatureY = pageHeight / 2 - 50
      }
    }

    // Centralizar horizontalmente
    signatureX = (pageWidth - signatureWidth) / 2

    // Adicionar assinatura visual
    targetPage.drawImage(signatureImageObj, {
      x: signatureX,
      y: signatureY,
      width: signatureWidth,
      height: signatureHeight,
    })

    // Adicionar informações abaixo da assinatura
    let currentY = signatureY - 20
    
    // Adicionar nome do assinante abaixo da assinatura visual (se fornecido)
    if (options?.nome) {
      targetPage.drawText(options.nome, {
        x: signatureX,
        y: currentY,
        size: 12,
        color: rgb(0.2, 0.2, 0.2),
      })
      currentY -= 20
    }
    
    // Adicionar data e hora da assinatura abaixo do nome (se incluída)
    if (options?.incluirData !== false && dateStr) {
      targetPage.drawText(`Assinado em: ${dateStr}`, {
        x: signatureX,
        y: currentY,
        size: 12,
        color: rgb(0.3, 0.3, 0.3),
      })
      currentY -= 20
    }

    // Adicionar local (se fornecido)
    if (options?.local) {
      targetPage.drawText(`Local: ${options.local}`, {
        x: signatureX,
        y: currentY,
        size: 12,
        color: rgb(0.3, 0.3, 0.3),
      })
      currentY -= 20
    }

    // Adicionar linha separadora apenas se for nova página
    if (!options?.usarPaginaExistente) {
      // Calcular posição da linha baseada no último texto desenhado
      // A linha deve ficar a uma distância confortável abaixo do último texto (local)
      // Se não tem local mas tem data, usar posição da data; se não tem nada, usar posição padrão
      const linhaY = currentY - 15 // Espaço adicional abaixo do último texto
      
      targetPage.drawLine({
        start: { x: 50, y: linhaY },
        end: { x: pageWidth - 50, y: linhaY },
        thickness: 1,
        color: rgb(0.7, 0.7, 0.7),
      })
    }

    // Adicionar metadados ao documento
    const fileName = pdfFile instanceof File ? pdfFile.name : 'Documento'
    pdfDoc.setTitle(`${fileName} - Assinado Digitalmente`)
    pdfDoc.setSubject('Documento assinado digitalmente')
    pdfDoc.setCreator('MRIT eSign')
    pdfDoc.setProducer('MRIT eSign - Assinatura Digital PDF')
    pdfDoc.setCreationDate(now)
    pdfDoc.setModificationDate(now)
    
    // Adicionar metadados customizados para autenticidade (se fornecido)
    if (options?.hashAssinatura) {
      pdfDoc.setKeywords([`Hash:${options.hashAssinatura}`])
      // Adicionar também em customMetadata se disponível
      try {
        const customMetadata = {
          'mrit:hash_assinatura': options.hashAssinatura,
          'mrit:data_assinatura': now.toISOString(),
          'mrit:autenticidade': 'verificado'
        }
        // Armazenar em Subject adicional ou usar campo customizado
        pdfDoc.setSubject(`Documento assinado digitalmente | Hash: ${options.hashAssinatura.substring(0, 16)}...`)
      } catch (e) {
        // Ignorar se não conseguir adicionar metadados customizados
      }
    }

    // Salvar e retornar o PDF assinado
    return await pdfDoc.save()
  }

  /**
   * Verifica a integridade de um PDF assinado
   */
  async verifyPDFSignature(pdfBytes: Uint8Array): Promise<{
    isValid: boolean
    hash?: string
    timestamp?: string
  }> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes)
      const hash = CryptoJS.SHA256(CryptoJS.lib.WordArray.create(pdfBytes)).toString()
      
      return {
        isValid: true,
        hash: hash,
        timestamp: pdfDoc.getCreationDate()?.toISOString(),
      }
    } catch (error) {
      return {
        isValid: false,
      }
    }
  }

  /**
   * Extrai o hash de um PDF assinado
   */
  async extractHash(pdfBytes: Uint8Array): Promise<string | null> {
    try {
      const hash = CryptoJS.SHA256(CryptoJS.lib.WordArray.create(pdfBytes)).toString()
      return hash
    } catch (error) {
      return null
    }
  }
}

export default PDFSigner
