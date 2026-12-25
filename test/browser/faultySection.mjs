import { registerHooks } from 'node:module'

/**
 * Loaded into the production server before it starts (`node --import`): the
 * hero fails the way its heading says. The build itself is untouched.
 */
const SECTION = /\/chunks\/build\/HeroBanner-[\w-]+\.mjs$/

const SOURCE = `export default {
  props: ['heading'],
  setup({ heading }) {
    const fail = () => { throw new Error('a fault in a section') }
    if (heading === 'setup') fail()
    if (heading === 'await') return Promise.resolve().then(fail)
    return () => heading === 'render' ? fail() : null
  },
}`

/** The row of elements a section holds in an open slot fails when it holds one: its own file, with a setup that throws. */
const SLOT = /\/chunks\/build\/ElementGroup-[\w-]+\.mjs$/
const SLOT_NAME = '__name:"PageSectionElementGroup"'

function withFailingSlot(loaded) {
  const source = String(loaded.source)
  if (!source.includes(SLOT_NAME)) throw new Error('The build names the open slot in another way: faultySection.mjs')
  return { ...loaded, source: source.replace(SLOT_NAME, `${SLOT_NAME},setup({ group }) { if (group?.elements?.length) throw new Error('a fault in a slot') }`) }
}

registerHooks({
  load(url, context, nextLoad) {
    if (SECTION.test(url)) return { format: 'module', source: SOURCE, shortCircuit: true }
    const loaded = nextLoad(url, context)
    return SLOT.test(url) ? withFailingSlot(loaded) : loaded
  },
})
