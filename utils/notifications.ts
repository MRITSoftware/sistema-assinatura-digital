// Utilitário para mostrar notificações (substitui alert)

type NotificationType = 'success' | 'error' | 'warning' | 'info'

interface Notification {
  id: string
  type: NotificationType
  message: string
}

let notificationQueue: Notification[] = []
let listeners: Array<(notifications: Notification[]) => void> = []

export function showNotification(type: NotificationType, message: string) {
  const id = Math.random().toString(36).substr(2, 9)
  notificationQueue.push({ id, type, message })
  listeners.forEach(l => l([...notificationQueue]))
  
  // Auto-remover após 5 segundos
  setTimeout(() => {
    notificationQueue = notificationQueue.filter(n => n.id !== id)
    listeners.forEach(l => l([...notificationQueue]))
  }, 5000)
}

export function subscribeToNotifications(callback: (notifications: Notification[]) => void) {
  listeners.push(callback)
  callback([...notificationQueue])
  
  return () => {
    listeners = listeners.filter(l => l !== callback)
  }
}

export function removeNotification(id: string) {
  notificationQueue = notificationQueue.filter(n => n.id !== id)
  listeners.forEach(l => l([...notificationQueue]))
}

// Funções auxiliares
export const notify = {
  success: (message: string) => showNotification('success', message),
  error: (message: string) => showNotification('error', message),
  warning: (message: string) => showNotification('warning', message),
  info: (message: string) => showNotification('info', message),
}

// Substituir window.alert globalmente
if (typeof window !== 'undefined') {
  const originalAlert = window.alert
  window.alert = function(message: string) {
    notify.info(message)
    // Ainda chama o alert original para casos especiais
    // originalAlert(message)
  }
}

