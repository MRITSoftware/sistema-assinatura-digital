import { NextRequest, NextResponse } from 'next/server'
import { validarCodigoAssinatura, obterProximoAssinanteDisponivel, adicionarAssinaturaAssinante } from '@/lib/codigos'
import { obterClientePorId } from '@/lib/auth'
import { getDB } from '@/lib/db'
import { enviarEmailAssinatura } from '@/lib/email'
import { definirDataExpiracaoDocumento } from '@/lib/limpeza-documentos'
import * as auditoriaAssinaturas from '@/lib/auditoria-assinaturas'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { codigo, nome, cpf, email, assinaturaImage, local, dataAssinatura } = body

    if (!codigo || !nome || !cpf || !email || !assinaturaImage) {
      return NextResponse.json(
        { success: false, message: 'Dados incompletos' },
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

    // Buscar próximo assinante disponível
    const assinante = obterProximoAssinanteDisponivel(validacao.codigoInfo.id)

    if (!assinante) {
      return NextResponse.json(
        { success: false, message: 'Todas as assinaturas já foram completadas' },
        { status: 400 }
      )
    }

    // Obter IP e User-Agent do cliente para auditoria
    const ipAddress = request.headers.get('x-forwarded-for') || 
                     request.headers.get('x-real-ip') || 
                     request.ip || 
                     'desconhecido'
    const userAgent = request.headers.get('user-agent') || 'desconhecido'
    
    // Gerar hash único da assinatura para comprovação
    const timestampAssinatura = new Date().toISOString()
    const pdfBase64 = validacao.codigoInfo.pdf_base64
    const hashAssinatura = auditoriaAssinaturas.gerarHashAssinatura(
      pdfBase64,
      assinaturaImage,
      nome,
      cpf,
      email,
      validacao.codigoInfo.id,
      timestampAssinatura
    )
    
    // Adicionar assinatura com hash e dados de auditoria
    const resultado = adicionarAssinaturaAssinante(
      assinante.id,
      nome,
      cpf,
      email,
      assinaturaImage,
      local,
      dataAssinatura,
      hashAssinatura,
      ipAddress,
      userAgent
    )

    if (!resultado.success) {
      return NextResponse.json(
        { success: false, message: resultado.message || 'Erro ao adicionar assinatura' },
        { status: 500 }
      )
    }

    // Buscar informações do código para enviar email
    const db = getDB()
    const codigoInfo = db.prepare(`
      SELECT cliente_criador_id, pdf_nome, total_assinantes, assinaturas_completas 
      FROM codigos_assinatura 
      WHERE id = ?
    `).get(validacao.codigoInfo.id) as any

    let todasCompletas = false
    if (codigoInfo) {
      // Verificar se todas as assinaturas foram completadas
      todasCompletas = codigoInfo.assinaturas_completas >= codigoInfo.total_assinantes
      
      // Se todas as assinaturas foram completadas, definir data de expiração
      if (todasCompletas) {
        definirDataExpiracaoDocumento(validacao.codigoInfo.id)
      }
      
      // Buscar cliente criador do documento
      const clienteCriador = obterClientePorId(codigoInfo.cliente_criador_id)
      
      // Enviar email para o criador do documento notificando sobre a assinatura
      if (clienteCriador?.email) {
        try {
          if (todasCompletas) {
            // Se todas as assinaturas foram completadas, enviar email de conclusão
            console.log('Todas as assinaturas completas. Enviando email para criador:', clienteCriador.email)
            const emailResult = await enviarEmailAssinatura(
              clienteCriador.email,
              clienteCriador.nome || 'Cliente',
              codigoInfo.pdf_nome,
              `Todos os ${codigoInfo.total_assinantes} assinantes`
            )
            console.log('Resultado do envio de email:', emailResult)
          } else {
            // Caso contrário, enviar email de notificação da assinatura individual
            console.log('Assinatura parcial. Enviando email para criador:', clienteCriador.email)
            const emailResult = await enviarEmailAssinatura(
              clienteCriador.email,
              clienteCriador.nome || 'Cliente',
              codigoInfo.pdf_nome,
              nome
            )
            console.log('Resultado do envio de email:', emailResult)
          }
        } catch (emailError) {
          console.error('Erro ao enviar email de notificação:', emailError)
          // Não falha a assinatura se o email falhar
        }
      } else {
        console.log('Email não enviado: criador não tem email cadastrado', {
          clienteId: codigoInfo.cliente_criador_id,
          temEmail: !!clienteCriador?.email
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Assinatura adicionada com sucesso!',
      todasCompletas: todasCompletas || false
    })
  } catch (error) {
    console.error('Erro ao processar assinatura:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

