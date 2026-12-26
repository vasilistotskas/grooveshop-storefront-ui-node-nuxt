<script lang="ts">
import type { PropType, SlotsType } from 'vue'

/**
 * What the store put in the open slot under the cart's lines
 * (`cart_main`'s `static`), after the one element it stands around. Without
 * any it is that element itself, with no mark of its own in the page: a cart
 * nobody saved is what it was.
 */
export default defineComponent({
  name: 'CartExtras',
  props: { group: { type: Object as PropType<ElementGroupProps>, default: undefined } },
  slots: Object as SlotsType<{ default: object }>,
  setup(props, { slots }) {
    const OpenSlot = resolveComponent('LazyPageSectionOpenSlot')
    return () => {
      const [around] = slots.default({})
      return props.group ? [around, h(OpenSlot, { group: props.group })] : around
    }
  },
})
</script>
