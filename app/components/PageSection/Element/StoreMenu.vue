<script lang="ts" setup>
/**
 * The `store_menu` element: a menu of the store (`useNavigation`, the one
 * request its header and footer make), in the page. A link to something that is
 * gone has left the menu already. A store that keeps no such menu of its own
 * has none here; the editor's preview says so.
 */
const props = defineProps<{ part: UiPart | undefined }>()

const { t } = useI18n({ useScope: 'global' })
const mark = useBuilderMark()
const linkTo = useLinkTo()
const onCanvas = useBuilderSurface() === 'canvas'
const { headerItems, footerColumns } = useNavigation()

const footer = computed(() => props.part?.menu === 'footer')
const upright = computed(() => props.part?.orientation === 'vertical')
/** The links in their groups: the header's are one without a name, the footer's a column each. */
const groups = computed(() => (footer.value ? footerColumns.value ?? [] : [{ label: undefined, children: headerItems.value ?? [] }]).filter(({ children }) => children.length > 0))
const addressOf = ({ to, href }: NavLink) => href ?? (to ? linkTo(to) : undefined)
</script>

<template>
  <nav
    v-if="part && groups.length"
    v-bind="mark(part)"
    :aria-label="t(footer ? 'elements.footer_menu' : 'elements.header_menu')"
    :class="['flex w-full flex-wrap gap-x-10 gap-y-6 text-start', upright && `
      flex-col
    `]"
  >
    <div
      v-for="(group, at) in groups"
      :key="at"
      class="max-w-full"
    >
      <p
        v-if="group.label"
        :id="`${part.nodeId}-${at}`"
        class="mb-2 text-sm font-semibold wrap-anywhere text-highlighted"
      >
        {{ group.label }}
      </p>
      <ul
        :aria-labelledby="group.label ? `${part.nodeId}-${at}` : undefined"
        :class="footer || upright ? 'flex flex-col gap-1' : `
          flex flex-wrap gap-x-6 gap-y-1
        `"
      >
        <li
          v-for="(link, index) in group.children"
          :key="index"
        >
          <NuxtLink
            :to="addressOf(link)"
            :target="link.href ? '_blank' : undefined"
            class="
              inline-flex max-w-full items-center gap-1.5 py-1 text-sm
              wrap-anywhere text-toned
              hover:text-highlighted
              focus-visible:outline-2 focus-visible:outline-primary
              aria-[current=page]:font-semibold
              aria-[current=page]:text-highlighted
            "
          >
            <UIcon
              v-if="link.icon"
              :name="link.icon"
              class="size-4 shrink-0"
            />
            {{ link.label }}
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
  <LazyPageSectionElementEmptyNote
    v-else-if="part && onCanvas"
    v-bind="mark(part)"
  />
</template>
