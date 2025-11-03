import { getDB } from './db'

/**
 * Verifica se o cliente tem créditos disponíveis para assinar
 */
export function verificarCreditosDisponiveis(clienteId: number): {
  podeAssinar: boolean
  creditos: number
  ilimitado: boolean
  message?: string
} {
  const db = getDB()
  
  const cliente = db.prepare(`
    SELECT creditos_assinatura, ilimitado 
    FROM clientes 
    WHERE id = ?
  `).get(clienteId) as { creditos_assinatura: number; ilimitado: boolean } | undefined

  if (!cliente) {
    return {
      podeAssinar: false,
      creditos: 0,
      ilimitado: false,
      message: 'Cliente não encontrado'
    }
  }

  if (cliente.ilimitado) {
    return {
      podeAssinar: true,
      creditos: -1, // -1 indica ilimitado
      ilimitado: true
    }
  }

  if (cliente.creditos_assinatura > 0) {
    return {
      podeAssinar: true,
      creditos: cliente.creditos_assinatura,
      ilimitado: false
    }
  }

  return {
    podeAssinar: false,
    creditos: cliente.creditos_assinatura,
    ilimitado: false,
    message: 'Você não tem créditos disponíveis. Por favor, adquira mais créditos para continuar.'
  }
}

/**
 * Debita um crédito do cliente após criar um código de assinatura
 */
export function debitarCredito(clienteId: number): {
  success: boolean
  message?: string
  creditosRestantes?: number
} {
  const db = getDB()

  // Verificar se tem créditos ou é ilimitado
  const verificação = verificarCreditosDisponiveis(clienteId)
  
  if (!verificação.podeAssinar) {
    return {
      success: false,
      message: verificação.message || 'Sem créditos disponíveis'
    }
  }

  // Se for ilimitado, não precisa debitar
  if (verificação.ilimitado) {
    return {
      success: true,
      creditosRestantes: -1
    }
  }

  // Debitar um crédito
  try {
    db.prepare(`
      UPDATE clientes 
      SET creditos_assinatura = creditos_assinatura - 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND creditos_assinatura > 0
    `).run(clienteId)

    const clienteAtualizado = db.prepare(`
      SELECT creditos_assinatura FROM clientes WHERE id = ?
    `).get(clienteId) as { creditos_assinatura: number } | undefined

    if (clienteAtualizado && clienteAtualizado.creditos_assinatura >= 0) {
      return {
        success: true,
        creditosRestantes: clienteAtualizado.creditos_assinatura
      }
    }

    return {
      success: false,
      message: 'Erro ao debitar crédito'
    }
  } catch (error) {
    console.error('Erro ao debitar crédito:', error)
    return {
      success: false,
      message: 'Erro ao debitar crédito'
    }
  }
}

/**
 * Adiciona créditos ao cliente
 */
export function adicionarCreditos(clienteId: number, quantidade: number): {
  success: boolean
  message?: string
  creditosAtuais?: number
} {
  const db = getDB()

  try {
    db.prepare(`
      UPDATE clientes 
      SET creditos_assinatura = creditos_assinatura + ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(quantidade, clienteId)

    const cliente = db.prepare(`
      SELECT creditos_assinatura FROM clientes WHERE id = ?
    `).get(clienteId) as { creditos_assinatura: number } | undefined

    return {
      success: true,
      creditosAtuais: cliente?.creditos_assinatura || 0
    }
  } catch (error) {
    console.error('Erro ao adicionar créditos:', error)
    return {
      success: false,
      message: 'Erro ao adicionar créditos'
    }
  }
}

/**
 * Define créditos absolutos para o cliente
 */
export function definirCreditos(clienteId: number, quantidade: number): {
  success: boolean
  message?: string
} {
  const db = getDB()

  try {
    db.prepare(`
      UPDATE clientes 
      SET creditos_assinatura = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(quantidade, clienteId)

    return {
      success: true
    }
  } catch (error) {
    console.error('Erro ao definir créditos:', error)
    return {
      success: false,
      message: 'Erro ao definir créditos'
    }
  }
}

/**
 * Define se o cliente tem créditos ilimitados
 */
export function definirIlimitado(clienteId: number, ilimitado: boolean): {
  success: boolean
  message?: string
} {
  const db = getDB()

  try {
    db.prepare(`
      UPDATE clientes 
      SET ilimitado = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(ilimitado ? 1 : 0, clienteId)

    return {
      success: true
    }
  } catch (error) {
    console.error('Erro ao definir ilimitado:', error)
    return {
      success: false,
      message: 'Erro ao definir créditos ilimitados'
    }
  }
}

/**
 * Obtém informações de créditos do cliente
 */
export function obterCreditos(clienteId: number): {
  creditos: number
  ilimitado: boolean
} {
  const db = getDB()

  const cliente = db.prepare(`
    SELECT creditos_assinatura, ilimitado 
    FROM clientes 
    WHERE id = ?
  `).get(clienteId) as { creditos_assinatura: number; ilimitado: boolean } | undefined

  return {
    creditos: cliente?.creditos_assinatura || 0,
    ilimitado: cliente?.ilimitado || false
  }
}

