'use client'

import { useRef, useState } from 'react'
import SignatureCanvas from 'react-signature-canvas'

interface SignaturePadProps {
  onSave: (signature: string) => void
  onCancel: () => void
}

export default function SignaturePad({ onSave, onCancel }: SignaturePadProps) {
  const sigPadRef = useRef<SignatureCanvas>(null)
  const [isEmpty, setIsEmpty] = useState(true)

  const handleClear = () => {
    sigPadRef.current?.clear()
    setIsEmpty(true)
  }

  const handleSave = () => {
    if (sigPadRef.current && !sigPadRef.current.isEmpty()) {
      const dataURL = sigPadRef.current.toDataURL('image/png')
      onSave(dataURL)
      setIsEmpty(true)
    }
    // O botão já está desabilitado quando isEmpty é true, então não precisa mostrar alert
  }

  const handleEnd = () => {
    if (sigPadRef.current && !sigPadRef.current.isEmpty()) {
      setIsEmpty(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="border-2 border-gray-300 rounded-lg bg-white p-4">
        <SignatureCanvas
          ref={sigPadRef}
          canvasProps={{
            className: 'w-full h-48 border border-gray-300 rounded',
          }}
          onEnd={handleEnd}
        />
      </div>
      <div className="flex gap-3">
        <button
          onClick={handleClear}
          className="flex-1 bg-red-500 text-white py-2 px-4 rounded-lg font-semibold hover:bg-red-600 transition-colors"
        >
          Limpar
        </button>
        <button
          onClick={onCancel}
          className="flex-1 bg-gray-500 text-white py-2 px-4 rounded-lg font-semibold hover:bg-gray-600 transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={handleSave}
          disabled={isEmpty}
          className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg font-semibold hover:bg-indigo-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          Salvar Assinatura
        </button>
      </div>
    </div>
  )
}
