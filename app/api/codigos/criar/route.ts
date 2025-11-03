import { NextRequest, NextResponse } from 'next/server'
import { verificarTokenSemBanco } from '@/lib/jwt'
import { criarCodigoAssinatura } from '@/lib/codigos'
import { verificarCreditosDisponiveis, debitarCredito } from '@/lib/creditos'
import { getDB } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Não autenticado' },
        { status: 401 }
      )
    }

    const tokenValido = verificarTokenSemBanco(token)
    if (!tokenValido.valid || !tokenValido.clienteId) {
      return NextResponse.json(
        { success: false, message: 'Token inválido' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { totalAssinantes, pdfBase64, pdfNome, primeiraAssinatura, pdfAssinadoBase64 } = body

    if (!totalAssinantes || totalAssinantes < 1) {
      return NextResponse.json(
        { success: false, message: 'Número de assinantes inválido' },
        { status: 400 }
      )
    }

    if (!pdfBase64 || !pdfNome) {
      return NextResponse.json(
        { success: false, message: 'PDF não fornecido' },
        { status: 400 }
      )
    }

    // Verificar se o cliente tem créditos disponíveis
    const verificaçãoCreditos = verificarCreditosDisponiveis(tokenValido.clienteId)
    
    if (!verificaçãoCreditos.podeAssinar) {
      return NextResponse.json(
        { 
          success: false, 
          message: verificaçãoCreditos.message || 'Você não tem créditos disponíveis',
          semCreditos: true,
          creditos: verificaçãoCreditos.creditos
        },
        { status: 403 }
      )
    }

    // Criar documento no banco
    const db = getDB()
    const documentoResult = db.prepare(`
      INSERT INTO documentos (cliente_id, nome_arquivo, caminho_arquivo, status)
      VALUES (?, ?, ?, 'pendente')
    `).run(
      tokenValido.clienteId,
      pdfNome,
      'temporario'
    )

    // Se for assinatura única (totalAssinantes = 1), usar o PDF já assinado se fornecido
    const pdfParaSalvar = totalAssinantes === 1 && pdfAssinadoBase64 
      ? pdfAssinadoBase64 
      : pdfBase64

    // Criar código de assinatura
    const resultado = criarCodigoAssinatura(
      documentoResult.lastInsertRowid as number,
      tokenValido.clienteId,
      totalAssinantes,
      pdfParaSalvar,
      pdfNome,
      primeiraAssinatura
    )

    if (resultado.success && resultado.codigo) {
      // Debitar um crédito do cliente
      const debito = debitarCredito(tokenValido.clienteId)
      
      if (!debito.success) {
        // Se falhar ao debitar, ainda retorna o código mas avisa
        console.error('Erro ao debitar crédito:', debito.message)
      }

      // Se for assinatura única, marcar como completa imediatamente
      if (totalAssinantes === 1 && resultado.codigoId) {
        const db = getDB()
        db.prepare(`
          UPDATE codigos_assinatura 
          SET assinaturas_completas = 1
          WHERE id = ?
        `).run(resultado.codigoId)

        // Definir data de expiração (30 dias)
        try {
          const { definirDataExpiracaoDocumento } = require('@/lib/limpeza-documentos')
          definirDataExpiracaoDocumento(resultado.codigoId)
        } catch (error) {
          console.error('Erro ao definir data de expiração:', error)
        }
      }

      return NextResponse.json({
        success: true,
        codigo: resultado.codigo,
        creditosRestantes: debito.creditosRestantes,
        concluido: totalAssinantes === 1 // Indica se está completo para assinatura única
      })
    }

    return NextResponse.json(
      { success: false, message: resultado.message || 'Erro ao criar código' },
      { status: 500 }
    )
  } catch (error) {
    console.error('Erro ao criar código:', error)
    return NextResponse.json(
      { success: false, message: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

