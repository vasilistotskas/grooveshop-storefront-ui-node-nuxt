import type { ComponentPublicInstance, InjectionKey } from 'vue'

type TrackingSection = () => { section: BuilderSection, position: number }
const TRACKING_SECTION: InjectionKey<TrackingSection> = Symbol('tracking-section')

export function provideTrackingSection(section: TrackingSection) {
  provide(TRACKING_SECTION, section)
}

export function useTrackingSection() {
  return inject(TRACKING_SECTION, undefined)
}

/**
 * Bind to the creative itself so the carousel's navigation controls never count as a selection,
 * and count only a followed link: a click on its text or on the hero's search field is no selection.
 */
export function usePromotionTracking(title: () => string | undefined) {
  const section = useTrackingSection()
  const ga4 = useGA4()
  const creatives = shallowReactive(new Map<number, { element: HTMLElement, payload: GA4PromotionData }>())
  const viewed = reactive(new Set<number>())

  useGA4Visibility(ga4.canTrack, () => [...creatives].flatMap(([slot, creative]) =>
    viewed.has(slot) ? [] : [creative.element]), (element) => {
    for (const [slot, creative] of creatives) {
      if (creative.element === element) {
        ga4.trackViewPromotion(creative.payload)
        viewed.add(slot)
        break
      }
    }
  })

  return (index?: number, name?: string) => {
    if (!section || import.meta.server) return {}
    const block = section()
    const slot = index ?? block.position
    const promotion = title() || name
    const creative = name || promotion
    const payload = {
      promotion_id: block.section.id,
      ...(promotion && { promotion_name: promotion }),
      ...(creative && { creative_name: creative }),
      creative_slot: String(slot),
    }

    return {
      ref(target: Element | ComponentPublicInstance | null) {
        const element = target instanceof Element ? target : unrefElement(target)
        if (element instanceof HTMLElement) creatives.set(slot, { element, payload })
        else creatives.delete(slot)
      },
      onClickCapture(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('a[href]')) ga4.trackSelectPromotion(payload)
      },
    }
  }
}
