declare module 'react-signature-canvas' {
  import { Component } from 'react'

  export interface SignatureCanvasProps {
    canvasProps?: React.CanvasHTMLAttributes<HTMLCanvasElement>
    backgroundColor?: string
    penColor?: string
    minWidth?: number
    maxWidth?: number
    throttle?: number
    minDistance?: number
    velocityFilterWeight?: number
    dotSize?: number | (() => number)
    onEnd?: () => void
    onBegin?: () => void
    clearOnResize?: boolean
  }

  export default class SignatureCanvas extends Component<SignatureCanvasProps> {
    clear: () => void
    isEmpty: () => boolean
    fromDataURL: (dataURL: string) => void
    toDataURL: (type?: string, encoderOptions?: number) => string
    fromData: (points: any[]) => void
    toData: () => any[]
    getCanvas: () => HTMLCanvasElement | null
    getTrimmedCanvas: () => HTMLCanvasElement | null
  }
}

