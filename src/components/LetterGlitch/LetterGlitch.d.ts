import type { CSSProperties, ReactElement } from 'react'

export type LetterGlitchClickEffect = 'tear' | 'burst' | 'none'

export interface LetterGlitchProps {
  /** Colours that glitching letters light up in. Up to 8. */
  glitchColors?: string[]
  baseColor?: string
  characters?: string
  fontFamily?: string
  fontSize?: number
  spacing?: number
  density?: number
  baseOpacity?: number
  glitchAmount?: number
  speed?: number
  smooth?: boolean
  interactive?: boolean
  cursorRadius?: number
  clickEffect?: LetterGlitchClickEffect
  flow?: number
  edgeFade?: number
  centerFade?: number
  intro?: boolean
  lightMode?: boolean
  backgroundColor?: string
  dpr?: number
  className?: string
  style?: CSSProperties
}

declare function LetterGlitch(props: LetterGlitchProps): ReactElement

export default LetterGlitch
