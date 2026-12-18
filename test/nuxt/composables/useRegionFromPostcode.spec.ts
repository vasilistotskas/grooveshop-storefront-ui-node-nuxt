import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { nextTick, reactive, ref } from 'vue'
import { makeCountry } from '~~/test/fixtures/country'
import { makeRegion } from '~~/test/fixtures/shippingPolicy'
import { useRegionFromPostcode } from '~/composables/useRegionFromPostcode'

registerEndpoint('/api/texts/overrides', () => ({}))

const country = makeCountry()
const first = makeRegion({ postcodePrefixes: ['15', '17'] })
const second = makeRegion({ alpha: 'GR-B', sortOrder: 2, postcodePrefixes: ['17', '54'] })

function setup() {
  const state = reactive({ zipcode: '', country: first.country, region: '' })
  const regions = ref([first, second])
  useRegionFromPostcode(state, () => country, () => regions.value)
  return { state, regions }
}

describe('useRegionFromPostcode', () => {
  it('waits for a complete postcode before choosing a region', async () => {
    const { state } = setup()
    state.zipcode = '1512'
    await nextTick()
    expect(state.region).toBe('')
  })

  it('fills a unique match and follows a changed postcode', async () => {
    const { state } = setup()
    state.zipcode = '15124'
    await nextTick()
    expect(state.region).toBe(first.alpha)
    state.zipcode = '54123'
    await nextTick()
    expect(state.region).toBe(second.alpha)
  })

  it('leaves a manual choice alone even after a return to the original value', async () => {
    const { state } = setup()
    state.zipcode = '15124'
    await nextTick()
    state.region = second.alpha
    await nextTick()
    state.region = first.alpha
    state.zipcode = '54123'
    await nextTick()
    expect(state.region).toBe(first.alpha)
  })

  it('does nothing on a shared prefix', async () => {
    const { state } = setup()
    state.zipcode = '17123'
    await nextTick()
    expect(state.region).toBe('')
  })

  it('takes an automatic choice back when the postcode names no single region', async () => {
    const { state } = setup()
    state.zipcode = '15124'
    await nextTick()
    expect(state.region).toBe(first.alpha)
    state.zipcode = '17123'
    await nextTick()
    expect(state.region).toBe('')
    state.zipcode = '54123'
    await nextTick()
    expect(state.region).toBe(second.alpha)
  })

  it('keeps a manual choice when the postcode names no single region', async () => {
    const { state } = setup()
    state.zipcode = '15124'
    await nextTick()
    state.region = second.alpha
    state.zipcode = '17123'
    await nextTick()
    expect(state.region).toBe(second.alpha)
  })

  it('waits for the selected country’s regions and replaces the profile placeholder', async () => {
    const { state, regions } = setup()
    state.region = defaultSelectOptionChoose
    regions.value = [makeRegion({ country: 'CY' })]
    state.zipcode = '15124'
    await nextTick()
    expect(state.region).toBe(defaultSelectOptionChoose)
    regions.value = [first]
    await nextTick()
    expect(state.region).toBe(first.alpha)
  })
})
