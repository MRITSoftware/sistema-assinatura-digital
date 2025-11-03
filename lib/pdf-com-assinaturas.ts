import { obterAssinantesCodigo } from './codigos'
import PDFSigner from '@/utils/PDFSigner'

/**
 * Gera o PDF atualizado com todas as assinaturas já aplicadas
 */
export async function gerarPDFComAssinaturas(
  codigoId: number,
  pdfBase64Original: string
): Promise<string> {
  try {
    // Buscar todas as assinaturas já feitas
    const assinantes = obterAssinantesCodigo(codigoId)
    const assinaturasFeitas = assinantes.filter(a => a.assinado && a.assinatura_image && a.assinatura_image.length > 0)

    // Se não há assinaturas ainda, retornar o PDF original
    if (assinaturasFeitas.length === 0) {
      // Garantir que tem o prefixo correto
      if (pdfBase64Original.startsWith('data:')) {
        return pdfBase64Original
      }
      return `data:application/pdf;base64,${pdfBase64Original}`
    }

    // Converter base64 para Uint8Array
    const base64Data = pdfBase64Original.replace(/^data:application\/pdf;base64,/, '')
    const buffer = Buffer.from(base64Data, 'base64')
    let pdfBytes: Uint8Array = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)

    const signer = new PDFSigner()

    // Aplicar cada assinatura já feita
    // A primeira cria uma nova página, as seguintes usam a mesma página
    for (let i = 0; i < assinaturasFeitas.length; i++) {
      const assinante = assinaturasFeitas[i]
      if (assinante.assinatura_image && assinante.assinatura_image.length > 0) {
        try {
          pdfBytes = await signer.signPDF(
            pdfBytes,
            assinante.assinatura_image,
            {
              local: assinante.local || undefined,
              dataAssinatura: assinante.data_assinatura || undefined,
              incluirData: !!assinante.data_assinatura,
              usarPaginaExistente: i > 0, // Segunda assinatura em diante usa página existente
              espacoEntreAssinaturas: 140, // Espaço entre assinaturas na mesma página
              indiceAssinatura: i, // Índice para calcular posição Y
              nome: assinante.nome || undefined // Nome do assinante
            }
          )
        } catch (error) {
          console.error('Erro ao aplicar assinatura individual:', error)
          throw error
        }
      }
    }

    // Converter PDF final para base64
    const base64 = Buffer.from(pdfBytes).toString('base64')
    return `data:application/pdf;base64,${base64}`
  } catch (error) {
    console.error('Erro ao gerar PDF com assinaturas:', error)
    // Em caso de erro, retornar PDF original
    if (pdfBase64Original.startsWith('data:')) {
      return pdfBase64Original
    }
    return `data:application/pdf;base64,${pdfBase64Original}`
  }
}

