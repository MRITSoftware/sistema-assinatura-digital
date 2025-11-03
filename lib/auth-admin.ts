import { getDB } from './db'

/**
 * Verifica se um cliente é admin (compatível com Edge Runtime)
 */
export function verificarSeAdmin(clienteId: number): boolean {
  try {
    // Esta função será chamada apenas do lado do servidor
    // O middleware precisa usar outra abordagem
    return false // Será verificado via API
  } catch (error) {
    return false
  }
}

