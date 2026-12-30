<script lang="ts" setup>
import type { AccordionItem } from '#ui/types'

defineProps<{
  hideHours?: boolean
  hidePayments?: boolean
}>()

const localePath = useLocalePath()
const { columns } = useFooterLinks()
const mark = useBuilderMark()
// A click on a column's bar picks the column on the editor's preview and opens
// nothing, so there every panel starts open and its links can be picked too.
const onCanvas = useBuilderSurface() === 'canvas'

// The label alone, as the board draws the bars: no leading icon.
const items = computed<AccordionItem[]>(() =>
  columns.value.map(column => ({ label: column.label })),
)
</script>

<template>
  <footer
    class="
      w-full bg-primary-50
      md:pb-11
      lg:hidden
      dark:bg-primary-900
    "
  >
    <!-- `unmount-on-hide` defaults to TRUE, which drops every closed
         panel's body from the DOM. The desktop footer is not rendered
         at all on mobile (`v-if="isMobileOrTablet"` in the default
         layout), so under mobile-first indexing the ENTIRE footer link
         set — terms, privacy, cookies, contact and every operator menu
         row — was invisible to crawlers, orphaning those pages.
         Setting it false makes Reka render the body with
         `hidden="until-found"`: still collapsed, but present in the
         DOM, findable by find-in-page, and it auto-opens on
         `beforematch`. -->
    <!-- Sizing is deliberately keyed to the DESKTOP footer's scale
         (`text-sm` body, `size="lg"` link buttons) rather than picked
         by eye. These bars were `text-2xl` (24px) semibold with 32px
         leading icons — roughly twice the desktop type — so on a phone
         the four of them read as four large blue buttons and swallowed
         the fold, which is what the site owner reported.
         `text-base` keeps a section header a step above its links
         without competing with page content.

         The `bg-(--ui-secondary)` fill is intentionally untouched: it
         is a theme token shared by every tenant, so recolouring it
         here would silently restyle other stores. If the solid blue is
         itself the problem that is a theming decision, not a footer
         one. -->
    <UAccordion
      v-bind="mark.items(columns)"
      :type="onCanvas ? 'multiple' : 'single'"
      :default-value="onCanvas ? items.map((_, index) => String(index)) : undefined"
      :items="items"
      :unmount-on-hide="false"
      class="flex flex-col gap-2 px-4 pt-6"
      :ui="{
        item: 'border-0',
        trigger: 'min-h-12 gap-3 rounded-md bg-(--ui-secondary) px-4 py-2.5',
        label: `
          truncate text-[0.9375rem] font-semibold text-(--ui-on-secondary)
        `,
        trailingIcon: 'size-4.5 text-(--ui-on-secondary)',
      }"
    >
      <template
        v-if="mark.onCanvas"
        #default="{ item }"
      >
        <span :data-builder-text="mark.text('/label')">{{ item.label }}</span>
      </template>
      <template #body="{ index }">
        <div
          v-for="link in columns[index]?.children"
          :key="link.to"
          v-bind="mark(link)"
          class="
            text-primary-950
            dark:text-primary-50
          "
        >
          <!-- `lg`, not `md`: this matches the desktop footer's link
               size and keeps the row a comfortable tap target. Going
               smaller trims a few pixels of type at the cost of
               touch accessibility, which is the wrong trade on the
               surface that is only ever rendered on phones. -->
          <UButton
            :label="link.label"
            :icon="link.icon"
            :to="localePath(pathLocation(link.to))"
            class="font-medium"
            color="secondary"
            size="lg"
            type="button"
            variant="link"
          >
            <template
              v-if="mark.onCanvas"
              #default="{ ui }"
            >
              <span
                :data-builder-text="mark.text('/label')"
                data-slot="label"
                :class="ui.label()"
              >{{ link.label }}</span>
            </template>
          </UButton>
        </div>
      </template>
    </UAccordion>

    <!-- Same obligation as the desktop footer: the seller identity has
         to be on every page, not only the wide layout, and "σε εμφανές
         σημείο": visible without a tap. It therefore never sits inside
         a collapsed column, whichever column the operator marked for
         the desktop footer. Centered in its
         own padded block: as bare `px-4 pt-*` siblings these two sat
         flush against the last accordion bar and ran off the bottom
         edge of the page (no bottom padding, and the fixed mobile
         bottom nav overlapped them when enabled). -->
    <div class="flex flex-col items-center gap-2 px-4 pt-3 text-center">
      <WebsideMerchantIdentity />
      <WithdrawalLink
        class="
          flex min-h-11 items-center text-sm font-medium text-default underline
          underline-offset-4
        "
      />
      <WebsideFooterHoursBadge v-if="!hideHours" />
    </div>
    <WebsideFooterLegal
      stacked
      :hide-payments="hidePayments"
      class="px-4 pt-3 pb-6"
    />
  </footer>
</template>
