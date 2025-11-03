'use client'

import { useEffect, useState } from 'react'
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react'

export type NotificationType = 'success' | 'error' | 'warning' | 'info'

interface NotificationProps {
  type: NotificationType
  message: string
  onClose?: () => void
  duration?: number
}

const icons = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
}

const colors = {
  success: {
    bg: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-800',
    icon: 'text-green-600',
  },
  error: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-800',
    icon: 'text-red-600',
  },
  warning: {
    bg: 'bg-yellow-50',
    border: 'border-yellow-200',
    text: 'text-yellow-800',
    icon: 'text-yellow-600',
  },
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-800',
    icon: 'text-blue-600',
  },
}

export function Notification({ type, message, onClose, duration = 5000 }: NotificationProps) {
  const [isVisible, setIsVisible] = useState(true)
  const Icon = icons[type]
  const colorScheme = colors[type]

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setIsVisible(false)
        setTimeout(() => onClose?.(), 300)
      }, duration)

      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  if (!isVisible) return null

  return (
    <div
      className={`${colorScheme.bg} ${colorScheme.border} border-2 rounded-xl shadow-lg p-4 flex items-start gap-3 min-w-[300px] max-w-md animate-in slide-in-from-top-5 fade-in-0 duration-300`}
    >
      <Icon className={`${colorScheme.icon} flex-shrink-0 w-5 h-5 mt-0.5`} />
      <div className="flex-1">
        <p className={`${colorScheme.text} text-sm font-medium`}>{message}</p>
      </div>
      {onClose && (
        <button
          onClick={() => {
            setIsVisible(false)
            setTimeout(() => onClose(), 300)
          }}
          className={`${colorScheme.text} hover:opacity-70 transition-opacity flex-shrink-0`}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

// Hook para gerenciar notificações
let notificationQueue: Array<{ id: string; type: NotificationType; message: string }> = []
let listeners: Array<(notifications: typeof notificationQueue) => void> = []

export function useNotifications() {
  const [notifications, setNotifications] = useState<typeof notificationQueue>([])

  useEffect(() => {
    const listener = (newNotifications: typeof notificationQueue) => {
      setNotifications([...newNotifications])
    }
    listeners.push(listener)
    setNotifications([...notificationQueue])

    return () => {
      listeners = listeners.filter(l => l !== listener)
    }
  }, [])

  const showNotification = (type: NotificationType, message: string) => {
    const id = Math.random().toString(36).substr(2, 9)
    notificationQueue.push({ id, type, message })
    listeners.forEach(l => l([...notificationQueue]))
    
    // Auto-remover após 5 segundos
    setTimeout(() => {
      notificationQueue = notificationQueue.filter(n => n.id !== id)
      listeners.forEach(l => l([...notificationQueue]))
    }, 5000)
  }

  const removeNotification = (id: string) => {
    notificationQueue = notificationQueue.filter(n => n.id !== id)
    listeners.forEach(l => l([...notificationQueue]))
  }

  return {
    notifications,
    showNotification,
    removeNotification,
    success: (message: string) => showNotification('success', message),
    error: (message: string) => showNotification('error', message),
    warning: (message: string) => showNotification('warning', message),
    info: (message: string) => showNotification('info', message),
  }
}

// Componente de container de notificações
export default function NotificationContainer() {
  const [notifications, setNotifications] = useState<Array<{ id: string; type: NotificationType; message: string }>>([])

  useEffect(() => {
    const listener = (newNotifications: typeof notificationQueue) => {
      setNotifications([...newNotifications])
    }
    listeners.push(listener)
    setNotifications([...notificationQueue])

    return () => {
      listeners = listeners.filter(l => l !== listener)
    }
  }, [])

  const removeNotification = (id: string) => {
    notificationQueue = notificationQueue.filter(n => n.id !== id)
    listeners.forEach(l => l([...notificationQueue]))
  }

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {notifications.map(notification => (
        <Notification
          key={notification.id}
          type={notification.type}
          message={notification.message}
          onClose={() => removeNotification(notification.id)}
        />
      ))}
    </div>
  )
}

// Função global para mostrar notificações (substitui alert)
export function showNotification(type: NotificationType, message: string) {
  const id = Math.random().toString(36).substr(2, 9)
  notificationQueue.push({ id, type, message })
  listeners.forEach(l => l([...notificationQueue]))
  
  setTimeout(() => {
    notificationQueue = notificationQueue.filter(n => n.id !== id)
    listeners.forEach(l => l([...notificationQueue]))
  }, 5000)
}

// Funções auxiliares para usar em qualquer lugar
export const notify = {
  success: (message: string) => showNotification('success', message),
  error: (message: string) => showNotification('error', message),
  warning: (message: string) => showNotification('warning', message),
  info: (message: string) => showNotification('info', message),
}

