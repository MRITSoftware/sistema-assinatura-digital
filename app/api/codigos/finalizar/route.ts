import { NextRequest, NextResponse } from 'next/server'
import { validarCodigoAssinatura, obterAssinantesCodigo } from '@/lib/codigos'
import { getDB } from '@/lib/db'
import { obterClientePorId } from '@/lib/auth'
import { enviarEmailAssinatura } from '@/lib/email'
import PDFSigner from '@/utils/PDFSigner'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { codigo } = body

    if (!codigo) {
      return NextResponse.json(
        { success: false, message: 'Código não fornecido' },
        { status: 400 }
      )
    }

    // Validar código
    const validacao = validarCodigoAssinatura(codigo)
    if (!validacao.valid || !validacao.codigoInfo) {
      return NextResponse.json(
        { success: false, message: validacao.message || 'Código inválido' },
        { status: 400 }
      )
    }

    // Buscar todos os assinantes
    const assinantes = obterAssinantesCodigo(validacao.codigoInfo.id)

    // Verificar se todas as assinaturas foram completadas
    const todosAssinados = assinantes.every(a => a.assinado)
    if (!todosAssinados) {
      return NextResponse.json(
        { success: false, message: 'Ainda faltam assinaturas' },
        { status: 400 }
      )
    }

    // Combinar todas as assinaturas em um único PDF
    // Converter base64 para Uint8Array
    const base64Data = validacao.codigoInfo.pdf_base64.replace(/^data:application\/pdf;base64,/, '')
    const buffer = Buffer.from(base64Data, 'base64')
    let pdfBytes: Uint8Array = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)

    const signer = new PDFSigner()
    
    // Assinar com cada assinatura
    // A primeira cria uma nova página, as seguintes usam a mesma página
    for (let i = 0; i < assinantes.length; i++) {
      const assinante = assinantes[i]
      if (assinante.assinatura_image) {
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
      }
    }

    // Converter PDF final para base64
    const base64 = Buffer.from(pdfBytes).toString('base64')

    // Definir data de expiração do documento (30 dias após conclusão)
    const { definirDataExpiracaoDocumento } = require('@/lib/limpeza-documentos')
    definirDataExpiracaoDocumento(validacao.codigoInfo.id)

    // Enviar email para o criador do documento informando que todas as assinaturas foram concluídas
    try {
      const clienteCriador = obterClientePorId(validacao.codigoInfo.cliente_criador_id)
      
      if (clienteCriador?.email) {
        console.log('Documento finalizado. Enviando email de conclusão para criador:', clienteCriador.email)
        const emailResult = await enviarEmailAssinatura(
          clienteCriador.email,
          clienteCriador.nome || 'Cliente',
          validacao.codigoInfo.pdf_nome,
          `Todos os ${validacao.codigoInfo.total_assinantes} assinantes - Documento Finalizado`
        )
        console.log('Resultado do envio de email de finalização:', emailResult)
      } else {
        console.log('Email não enviado: criador não tem email cadastrado', {
          clienteId: validacao.codigoInfo.cliente_criador_id,
          temEmail: !!clienteCriador?.email
        })
      }
    } catch (emailError) {
      console.error('Erro ao enviar email de conclusão:', emailError)
      // Não falha a finalização se o email falhar
    }

    return NextResponse.json({
      success: true,
      pdfBase64: `data:application/pdf;base64,${base64}`,
      pdfNome: validacao.codigoInfo.pdf_nome
    })
  } catch (error) {
    console.error('Erro ao finalizar documento:', error)
    return NextResponse.json(
      { success: false, message: 'Erro ao finalizar documento' },
      { status: 500 }
    )
  }
}

