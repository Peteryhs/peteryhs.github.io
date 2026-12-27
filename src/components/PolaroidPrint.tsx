import { motion } from 'motion/react'
import { useRef } from 'react'
import type { Photo } from '../content/photos'

export interface Print {
  id: number
  photo: Photo
  /** Where the camera's film slot is, relative to the dock. */
  x: number
  y: number
  driftX: number
  tilt: number
}

// Matches .polaroid in details.css, so the print slides out of a fixed slot.
const PRINT_HEIGHT = 176

/** A photo sliding out of the camera. Drag it anywhere, or click it to put it away. */
export function PolaroidPrint({ print, reduce, onPutAway }: { print: Print; reduce: boolean; onPutAway: (byKeyboard: boolean) => void }) {
  const dragged = useRef(false)

  return (
    <motion.button
      type="button"
      className="polaroid"
      style={{ left: print.x, top: print.y }}
      aria-label={`Photo: ${print.photo.title}. Click to put it away.`}
      drag
      dragMomentum={false}
      whileDrag={{ scale: 1.05, zIndex: 1 }}
      initial={reduce ? false : { x: 0, y: -PRINT_HEIGHT, rotate: 0, clipPath: 'inset(100% -20% -20% -20%)' }}
      animate={{
        x: print.driftX,
        y: 0,
        rotate: print.tilt,
        clipPath: 'inset(0% -20% -20% -20%)',
        transitionEnd: { clipPath: 'none' },
      }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: reduce ? 0 : 0.16 } }}
      transition={reduce ? { duration: 0 } : {
              duration: 0.9,
              delay: 0.22,
              ease: 'linear',
              x: { duration: 0.35, delay: 1.12, ease: 'easeOut' },
              rotate: { duration: 0.35, delay: 1.12, ease: 'easeOut' },
            }}
      onPointerDownCapture={() => {
        dragged.current = false
      }}
      onDragStart={() => {
        dragged.current = true
      }}
      onClick={(e) => {
        e.stopPropagation()
        const byKeyboard = e.detail === 0
        if (dragged.current && !byKeyboard) return
        onPutAway(byKeyboard)
      }}
    >
      <span className="polaroid-window">
        <img src={print.photo.src} alt="" className="polaroid-img" draggable={false} />
      </span>
      <span className="polaroid-caption">{print.photo.title}</span>
    </motion.button>
  )
}
