import { useRef, useState } from 'preact/hooks'

export const ACTION_WIDTH = 144
const DRAG_THRESHOLD = 8

interface Drag {
  pointerId: number
  x: number
  y: number
  offset: number
  horizontal: boolean
}

export function useSwipeRow() {
  const [actionsOpen, setActionsOpen] = useState(false)
  const [dragOffset, setDragOffset] = useState<number | null>(null)
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const offset = actionsOpen ? -ACTION_WIDTH : 0

  function cancelDrag(event: PointerEvent) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    setDragOffset(null)
  }

  return {
    actionsOpen,
    setActionsOpen,
    revealX: dragOffset ?? offset,
    dragging: dragOffset !== null,
    rowHandlers: {
      onPointerDown(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0) return
        suppressClick.current = false
        drag.current = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          offset,
          horizontal: false,
        }
      },
      onPointerMove(event: PointerEvent) {
        const active = drag.current
        if (!active || active.pointerId !== event.pointerId) return

        const dx = event.clientX - active.x
        const dy = event.clientY - active.y
        if (!active.horizontal) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return
          suppressClick.current = true
          if (Math.abs(dy) >= Math.abs(dx)) {
            cancelDrag(event)
            return
          }
          active.horizontal = true
          const row = event.currentTarget as HTMLElement
          row.setPointerCapture(event.pointerId)
        }

        setDragOffset(Math.max(-ACTION_WIDTH, Math.min(0, active.offset + dx)))
      },
      onPointerUp(event: PointerEvent) {
        const active = drag.current
        if (!active || active.pointerId !== event.pointerId) return
        if (active.horizontal) {
          setActionsOpen(active.offset + event.clientX - active.x <= -ACTION_WIDTH / 2)
        }
        cancelDrag(event)
      },
      onPointerLeave(event: PointerEvent) {
        if (!drag.current?.horizontal) cancelDrag(event)
      },
      onPointerCancel: cancelDrag,
      onLostPointerCapture(event: PointerEvent) {
        if (event.target === event.currentTarget) cancelDrag(event)
      },
      onClickCapture(event: MouseEvent) {
        if (!suppressClick.current || event.detail === 0) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      },
    },
  }
}
