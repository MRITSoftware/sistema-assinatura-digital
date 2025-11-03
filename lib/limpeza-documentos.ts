import { getDB } from './db'

/**
 * Remove documentos assinados que expiraram (30 dias após conclusão)
 */
export function limparDocumentosExpirados(): { removidos: number } {
  const db = getDB()
  
  try {
    const agora = new Date()
    const agoraISO = agora.toISOString()
    
    // Buscar documentos que expiraram
    const documentosExpirados = db.prepare(`
      SELECT id, pdf_nome, cliente_criador_id 
      FROM codigos_assinatura 
      WHERE data_expiracao_documento IS NOT NULL 
      AND datetime(data_expiracao_documento) <= datetime(?)
      AND assinaturas_completas >= total_assinantes
    `).all(agoraISO) as any[]
    
    let removidos = 0
    
    for (const doc of documentosExpirados) {
      try {
        // Remover assinantes do código
        db.prepare('DELETE FROM assinantes_codigo WHERE codigo_id = ?').run(doc.id)
        
        // Remover código de assinatura
        db.prepare('DELETE FROM codigos_assinatura WHERE id = ?').run(doc.id)
        
        removidos++
        console.log(`Documento expirado removido: ${doc.pdf_nome} (ID: ${doc.id})`)
      } catch (error) {
        console.error(`Erro ao remover documento ${doc.id}:`, error)
      }
    }
    
    return { removidos }
  } catch (error) {
    console.error('Erro ao limpar documentos expirados:', error)
    return { removidos: 0 }
  }
}

/**
 * Define a data de expiração do documento (30 dias após a conclusão)
 */
export function definirDataExpiracaoDocumento(codigoId: number): void {
  const db = getDB()
  
  try {
    // Verificar se todas as assinaturas foram completadas
    const codigo = db.prepare(`
      SELECT total_assinantes, assinaturas_completas 
      FROM codigos_assinatura 
      WHERE id = ?
    `).get(codigoId) as any
    
    if (codigo && codigo.assinaturas_completas >= codigo.total_assinantes) {
      // Calcular data de expiração (30 dias a partir de agora)
      const dataExpiracao = new Date()
      dataExpiracao.setDate(dataExpiracao.getDate() + 30)
      
      // Atualizar data de expiração do documento
      db.prepare(`
        UPDATE codigos_assinatura 
        SET data_expiracao_documento = ? 
        WHERE id = ?
      `).run(dataExpiracao.toISOString(), codigoId)
      
      console.log(`Data de expiração definida para documento ${codigoId}: ${dataExpiracao.toISOString()}`)
    }
  } catch (error) {
    console.error('Erro ao definir data de expiração do documento:', error)
  }
}

