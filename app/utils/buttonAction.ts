import type { DataRecords } from '~~/shared/types/builderData'

/** A button's `action` setting as its section receives it: the record it acts on resolved, or why there is none. A store with a feature off gets the kind alone (`withoutDisabledActions`). */
export type ButtonElementAction
  = | { kind: 'addToCart' | 'addToFavourites', product?: ResolvedRef<ProductCard> }
    | { kind: 'copyCode', promotion?: ResolvedRef<DataRecords['promotion']> }
    // Without one there is none to open (`withoutLostWindows`).
    | { kind: 'openWindow', window?: string }

/** An action on a product, ready to run. */
export interface ProductButtonAction {
  kind: 'addToCart' | 'addToFavourites'
  product: ProductCard
}

/** The action that copies an offer's code, ready to run. */
export interface CodeButtonAction {
  kind: 'copyCode'
  code: string
}

/** The action that opens a window of the page, by its node's id; none for one that is lost, which the editor's preview alone draws. */
export interface WindowButtonAction {
  kind: 'openWindow'
  window: string | undefined
}

/** An action with what it acts on at hand. */
export type ReadyButtonAction = ProductButtonAction | CodeButtonAction | WindowButtonAction

/**
 * The action ready to run, or `undefined` when there is nothing to act on: a
 * product, an offer or a window that is gone, a read that failed, an offer without a
 * code, a feature the store has off. Its button then draws nothing and the
 * section stays.
 */
export function readyButtonAction(action: ButtonElementAction): ReadyButtonAction | undefined {
  if (action.kind === 'copyCode') {
    const code = action.promotion?.status === 'ok' ? action.promotion.value.code : undefined
    return code ? { kind: action.kind, code } : undefined
  }
  if (action.kind === 'openWindow') return action.window ? { kind: action.kind, window: action.window } : undefined
  return action.product?.status === 'ok' ? { kind: action.kind, product: action.product.value } : undefined
}

/** Whether a product cannot be bought at all, whoever asks: it is not sold, or there is none. */
export const isSoldOut = ({ active, stock }: Pick<ProductCard, 'active' | 'stock'>): boolean => active === false || stock === 0

/**
 * What an action hands the button that draws it (`PageSection/Button`): its
 * label, a code to read beside it, and what `UButton` takes for its state.
 */
export interface ButtonActionDrawing {
  label: string
  code?: string
  control: {
    'onClick': (event: MouseEvent) => Promise<void>
    'aria-label'?: string
    'aria-pressed'?: 'true' | 'false'
    'aria-haspopup'?: 'dialog'
    'aria-expanded'?: 'true' | 'false'
    'onPointerenter'?: () => void
    'onFocus'?: () => void
    'icon'?: string
    'loading'?: boolean
    'loadingAuto'?: boolean
    'disabled'?: boolean
  }
}
