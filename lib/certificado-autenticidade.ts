import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { obterInformacoesAutenticidadeDocumento } from './auditoria-assinaturas'

/**
 * Gera um PDF certificado de autenticidade com todas as informações de assinatura
 */
export async function gerarCertificadoAutenticidade(codigoId: number): Promise<Uint8Array> {
  const informacoes = obterInformacoesAutenticidadeDocumento(codigoId)
  
  if (!informacoes) {
    throw new Error('Documento não encontrado')
  }

  // Criar novo PDF
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595, 842]) // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  
  const { width, height } = page.getSize()
  let y = height - 50

  // Título
  page.drawText('CERTIFICADO DE AUTENTICIDADE', {
    x: width / 2 - fontBold.widthOfTextAtSize('CERTIFICADO DE AUTENTICIDADE', 24) / 2,
    y,
    size: 24,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  })
  y -= 40

  page.drawText('eSign - Sistema de Assinatura Digital', {
    x: width / 2 - font.widthOfTextAtSize('eSign - Sistema de Assinatura Digital', 14) / 2,
    y,
    size: 14,
    font,
    color: rgb(0.3, 0.3, 0.3),
  })
  y -= 50

  // Informações do Documento
  page.drawText('INFORMAÇÕES DO DOCUMENTO', {
    x: 50,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.2, 0.2, 0.2),
  })
  y -= 30

  page.drawText(`Nome do Documento: ${informacoes.documento.nome}`, {
    x: 50,
    y,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  })
  y -= 20

  page.drawText(`ID do Documento: #${informacoes.documento.id}`, {
    x: 50,
    y,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  })
  y -= 20

  page.drawText(`Criado em: ${new Date(informacoes.documento.criadoEm).toLocaleString('pt-BR')}`, {
    x: 50,
    y,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  })
  y -= 20

  page.drawText(`Total de Assinantes: ${informacoes.documento.totalAssinantes}`, {
    x: 50,
    y,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  })
  y -= 20

  page.drawText(`Assinaturas Completas: ${informacoes.documento.assinaturasCompletas}`, {
    x: 50,
    y,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  })
  y -= 40

  // Informações dos Assinantes
  page.drawText('ASSINANTES', {
    x: 50,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.2, 0.2, 0.2),
  })
  y -= 30

  let currentPage = page
  informacoes.assinantes.forEach((assinante, index) => {
    if (y < 150) {
      // Nova página se necessário
      currentPage = pdfDoc.addPage([595, 842])
      y = height - 50
      currentPage.drawText('CERTIFICADO DE AUTENTICIDADE (continuação)', {
        x: 50,
        y,
        size: 14,
        font: fontBold,
        color: rgb(0.3, 0.3, 0.3),
      })
      y -= 30
    }

    currentPage.drawText(`Assinante ${index + 1}:`, {
      x: 50,
      y,
      size: 12,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    })
    y -= 20

    currentPage.drawText(`Nome: ${assinante.nome}`, {
      x: 70,
      y,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    })
    y -= 18

    currentPage.drawText(`CPF: ${assinante.cpf}`, {
      x: 70,
      y,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    })
    y -= 18

    currentPage.drawText(`Email: ${assinante.email}`, {
      x: 70,
      y,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    })
    y -= 18

    currentPage.drawText(`Data/Hora da Assinatura: ${new Date(assinante.dataAssinatura).toLocaleString('pt-BR')}`, {
      x: 70,
      y,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    })
    y -= 18

    if (assinante.local) {
      currentPage.drawText(`Local: ${assinante.local}`, {
        x: 70,
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      })
      y -= 18
    }

    // Hash de Autenticidade
    currentPage.drawText('Hash de Autenticidade:', {
      x: 70,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0, 0, 0),
    })
    y -= 18

    // Quebrar hash em linhas se muito longo
    const hash = assinante.hashAssinatura
    const chunkSize = 60
    for (let i = 0; i < hash.length; i += chunkSize) {
      const chunk = hash.substring(i, i + chunkSize)
      currentPage.drawText(chunk, {
        x: 70,
        y,
        size: 8,
        font: font,
        color: rgb(0.2, 0.2, 0.2),
      })
      y -= 15
    }

    // Informações de Auditoria
    if (assinante.ipAddress || assinante.userAgent) {
      y -= 10
      currentPage.drawText('Informações de Auditoria:', {
        x: 70,
        y,
        size: 10,
        font: fontBold,
        color: rgb(0, 0, 0),
      })
      y -= 18

      if (assinante.ipAddress) {
        currentPage.drawText(`IP: ${assinante.ipAddress}`, {
          x: 70,
          y,
          size: 9,
          font,
          color: rgb(0.3, 0.3, 0.3),
        })
        y -= 15
      }

      if (assinante.userAgent) {
        const userAgent = assinante.userAgent.length > 80 
          ? assinante.userAgent.substring(0, 80) + '...' 
          : assinante.userAgent
        currentPage.drawText(`Navegador: ${userAgent}`, {
          x: 70,
          y,
          size: 9,
          font,
          color: rgb(0.3, 0.3, 0.3),
        })
        y -= 15
      }
    }

    y -= 20
  })

  // Rodapé na última página
  const pages = pdfDoc.getPages()
  const lastPage = pages[pages.length - 1]
  y = 50
  lastPage.drawText('© 2025 MRIT eSign - Sistema de Assinatura Digital', {
    x: width / 2 - font.widthOfTextAtSize('© 2025 MRIT eSign - Sistema de Assinatura Digital', 10) / 2,
    y,
    size: 10,
    font,
    color: rgb(0.4, 0.4, 0.4),
  })
  y -= 20

  lastPage.drawText('Este certificado comprova a autenticidade da assinatura digital', {
    x: width / 2 - font.widthOfTextAtSize('Este certificado comprova a autenticidade da assinatura digital', 9) / 2,
    y,
    size: 9,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })
  y -= 20

  const dataGeracao = new Date().toLocaleString('pt-BR')
  lastPage.drawText(`Gerado em: ${dataGeracao}`, {
    x: width / 2 - font.widthOfTextAtSize(`Gerado em: ${dataGeracao}`, 9) / 2,
    y,
    size: 9,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  // Adicionar metadados
  pdfDoc.setTitle(`Certificado de Autenticidade - ${informacoes.documento.nome}`)
  pdfDoc.setSubject('Certificado de Autenticidade de Assinatura Digital')
  pdfDoc.setCreator('MRIT eSign')
  pdfDoc.setProducer('MRIT eSign - Sistema de Assinatura Digital')

  return await pdfDoc.save()
}

