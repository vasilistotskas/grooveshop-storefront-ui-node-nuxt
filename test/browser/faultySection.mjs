import { registerHooks } from 'node:module'

/**
 * Loaded into the production server before it starts (`node --import`): the
 * hero fails the way its heading says, in the platform's copy and in a design's
 * own. The build itself is untouched.
 */
const SECTION = /\/chunks\/build\/(?:HeroBanner|Hero)-[\w-]+\.mjs$/

const SOURCE = `export default {
  props: ['heading'],
  setup({ heading }) {
    const fail = () => { throw new Error('a fault in a section') }
    if (heading === 'setup') fail()
    if (heading === 'await') return Promise.resolve().then(fail)
    return () => heading === 'render' ? fail() : null
  },
}`

registerHooks({
  load: (url, context, nextLoad) => SECTION.test(url)
    ? { format: 'module', source: SOURCE, shortCircuit: true }
    : nextLoad(url, context),
})
