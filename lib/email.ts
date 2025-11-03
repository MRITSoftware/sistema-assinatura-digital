import nodemailer from 'nodemailer'

// Configuração do transporter de email - Titan Email (MRIT)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.titan.email',
  port: parseInt(process.env.SMTP_PORT || '465'),
  secure: true, // true para 465 (SMTPS)
  auth: {
    user: process.env.SMTP_USER || 'disparador@mrit.com.br',
    pass: process.env.SMTP_PASS || ''
  }
})

/**
 * Envia email de notificação quando um documento é assinado
 */
export async function enviarEmailAssinatura(
  emailDestinatario: string,
  nomeDestinatario: string,
  nomeDocumento: string,
  nomeAssinante: string
): Promise<{ success: boolean; message?: string }> {
  try {
    // Se não tiver configuração de email, apenas logar e retornar sucesso
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.log('Email não configurado. Notificação de assinatura:', {
        emailDestinatario,
        nomeDestinatario,
        nomeDocumento,
        nomeAssinante
      })
      return { success: true, message: 'Email não configurado (modo desenvolvimento)' }
    }

    const mailOptions = {
      from: `"eSign MRIT" <${process.env.SMTP_USER || 'disparador@mrit.com.br'}>`,
      to: emailDestinatario,
      subject: `📄 Documento Assinado: ${nomeDocumento}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
              border-radius: 10px 10px 0 0;
            }
            .content {
              background: #f9f9f9;
              padding: 30px;
              border-radius: 0 0 10px 10px;
            }
            .button {
              display: inline-block;
              padding: 12px 30px;
              background: #667eea;
              color: white;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 20px;
            }
            .info-box {
              background: white;
              padding: 20px;
              border-radius: 5px;
              margin: 20px 0;
              border-left: 4px solid #667eea;
            }
            .footer {
              text-align: center;
              margin-top: 30px;
              color: #666;
              font-size: 12px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>📄 Documento Assinado</h1>
          </div>
          <div class="content">
            <p>Olá <strong>${nomeDestinatario}</strong>,</p>
            
            <p>Informamos que o documento <strong>"${nomeDocumento}"</strong> foi assinado por:</p>
            
            <div class="info-box">
              <p><strong>Assinante:</strong> ${nomeAssinante}</p>
              <p><strong>Data:</strong> ${new Date().toLocaleString('pt-BR')}</p>
            </div>

            ${nomeAssinante.includes('Todos os') && nomeAssinante.includes('Documento Finalizado') 
              ? '<p style="color: #28a745; font-weight: bold;">✅ Todas as assinaturas foram concluídas! O documento está finalizado e disponível para download.</p>' 
              : '<p>Você pode acessar o sistema para visualizar o progresso das assinaturas.</p>'}

            <div style="text-align: center;">
              <a href="${process.env.NEXT_PUBLIC_BASE_URL || 'https://www.esign.mrit.com.br'}/dashboard" class="button">
                Acessar Sistema
              </a>
            </div>

            <div class="footer">
              <p>© 2025 MRIT eSign - Sistema de Assinatura Digital</p>
              <p>Este é um email automático, por favor não responda.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Documento Assinado
        
        Olá ${nomeDestinatario},
        
        Informamos que o documento "${nomeDocumento}" foi assinado por:
        - Assinante: ${nomeAssinante}
        - Data: ${new Date().toLocaleString('pt-BR')}
        
        ${nomeAssinante.includes('Todos os') && nomeAssinante.includes('Documento Finalizado') 
          ? '✅ Todas as assinaturas foram concluídas! O documento está finalizado e disponível para download.' 
          : 'Você pode acessar o sistema para visualizar o progresso das assinaturas.'}
        
        Acesse: ${process.env.NEXT_PUBLIC_BASE_URL || 'https://www.esign.mrit.com.br'}/dashboard
        
        © 2025 MRIT eSign - Sistema de Assinatura Digital
      `
    }

    const info = await transporter.sendMail(mailOptions)
    console.log('Email enviado com sucesso:', info.messageId)

    return {
      success: true,
      message: 'Email enviado com sucesso'
    }
  } catch (error: any) {
    console.error('Erro ao enviar email:', error)
    return {
      success: false,
      message: error.message || 'Erro ao enviar email'
    }
  }
}

/**
 * Verifica se o email está configurado
 */
export function emailConfigurado(): boolean {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS)
}

