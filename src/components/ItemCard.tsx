import { useState } from 'preact/hooks'
import type { Item } from '../types'
import { items } from '../state'
import { deleteItem, updateServings } from '../api'
import { ConfirmModal } from './ConfirmModal'
import { ACTION_WIDTH, useSwipeRow } from '../hooks/useSwipeRow'

interface ItemCardProps {
  item: Item
  onEdit: (item: Item) => void
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function patchItem(id: number, patch: Partial<Item>): void {
  items.value = items.value.map((i) => (i.id === id ? { ...i, ...patch } : i))
}

export function ItemCard({ item, onEdit }: ItemCardProps) {
  const [pending, setPending] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { actionsOpen, setActionsOpen, revealX, dragging, rowHandlers } = useSwipeRow()

  async function adjustServings(delta: number) {
    if (pending) return
    if (delta < 0 && item.servings <= 0) return

    const previousServings = item.servings
    patchItem(item.id, { servings: Math.max(0, previousServings + delta) })
    setPending(true)
    try {
      const result = await updateServings(item.id, delta)
      patchItem(item.id, { servings: result.servings })
    } catch {
      // Roll back the optimistic update on request failure.
      patchItem(item.id, { servings: previousServings })
    } finally {
      setPending(false)
    }
  }

  async function handleDeleteConfirm() {
    setDeleting(true)
    try {
      await deleteItem(item.id)
      items.value = items.value.filter((i) => i.id !== item.id)
      setConfirmOpen(false)
    } catch {
      // Leave the modal open with the item intact so the user can retry or cancel.
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div class="bg-white">
      <div class="relative isolate overflow-clip" style={{ touchAction: 'pan-y pinch-zoom' }} {...rowHandlers}>
        <div
          class={`relative z-10 select-none bg-white ${dragging ? '' : 'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out'}`}
          style={{ transform: `translateX(${revealX}px)` }}
        >
          <div class="flex min-h-16 items-center gap-2 px-3 py-2">
            <button
              type="button"
              disabled={pending || item.servings <= 0}
              onClick={() => adjustServings(-1)}
              aria-label="Decrease servings"
              class="w-11 h-11 shrink-0 rounded-full bg-red-600 text-white flex items-center justify-center hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              &minus;
            </button>

            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Hide' : 'Show'} details for ${item.name}`}
              onClick={() => setExpanded((open) => !open)}
              aria-keyshortcuts="ArrowLeft ArrowRight"
              onKeyDown={(event) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                event.preventDefault()
                setActionsOpen(event.key === 'ArrowLeft')
              }}
              class="min-h-11 min-w-0 flex-1 wrap-anywhere rounded-md px-2 text-left font-medium text-slate-900 hover:bg-slate-50"
            >
              {item.name}
            </button>

            <span
              class="shrink-0 text-lg font-semibold text-slate-500 text-right tabular-nums"
              aria-label={`${item.servings} ${item.servings === 1 ? 'serving' : 'servings'}`}
            >
              {item.servings}
            </span>

            <button
              type="button"
              disabled={pending}
              onClick={() => adjustServings(1)}
              aria-label="Increase servings"
              class="w-11 h-11 shrink-0 rounded-full bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>

          {expanded && (
            <div class="px-3 pb-4 flex flex-col gap-3">
              <div class="flex gap-2 flex-wrap">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    class="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {item.image_filename ? (
                <img
                  src={`/api/uploads/${item.image_filename}`}
                  alt={item.name}
                draggable={false}
                  class="w-full h-40 rounded-lg object-cover bg-slate-100"
                />
              ) : (
                <div class="w-full h-40 rounded-lg bg-slate-100 flex items-center justify-center text-2xl font-semibold text-slate-400">
                  {initials(item.name)}
                </div>
              )}
              <span class="text-sm text-slate-500">
                {item.servings} {item.servings === 1 ? 'serving' : 'servings'}
              </span>
            </div>
          )}
        </div>

        <div
          inert={!actionsOpen}
          aria-hidden={!actionsOpen}
          class="absolute inset-y-0 right-0 flex"
          style={{ width: `${ACTION_WIDTH}px` }}
        >
          <button
            type="button"
            onClick={() => {
              setActionsOpen(false)
              onEdit(item)
            }}
            aria-label={`Edit ${item.name}`}
            class="flex flex-1 items-center justify-center bg-slate-600 text-sm font-medium text-white hover:bg-slate-700"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setActionsOpen(false)
              setConfirmOpen(true)
            }}
            aria-label={`Delete ${item.name}`}
            class="flex flex-1 items-center justify-center bg-red-600 text-sm font-medium text-white hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Delete item?"
        message={`This will permanently remove "${item.name}" from your kitchen ledger.`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
