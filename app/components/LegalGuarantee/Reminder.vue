<script setup lang="ts">
/**
 * The reminder of the legal guarantee, before the order (Directive 2011/83/EU
 * art. 6(1)(l), art. 22a; ν. 2251/1994 art. 3β(1)(ιβ)): one line, on the
 * product page and above the order button, that opens the Commission's
 * notice. No store setting hides it and its words are locked
 * (`shared/constants/lockedTexts.ts`); a store that takes no orders (the
 * `cart` feature off) shows nothing.
 *
 * One component for every design, painted with tokens. The dialog and the
 * notice's file are asked for on the first opening.
 */
const { t } = useStoreI18n('components/LegalGuarantee/Reminder')
const cartEnabled = useStoreFeature('cart')
const dialog = reactive({ mounted: false, open: false })

function openNotice() {
  dialog.mounted = true
  dialog.open = true
}
</script>

<template>
  <div v-if="cartEnabled">
    <UButton
      color="neutral"
      variant="link"
      class="
        gap-2 p-0 text-start text-sm text-default underline underline-offset-4
        max-sm:min-h-11
      "
      aria-haspopup="dialog"
      data-testid="legal-guarantee-reminder"
      @click="openNotice"
    >
      <UIcon
        name="i-lucide-shield-check"
        class="size-5 shrink-0"
        aria-hidden="true"
      />
      <span>{{ t('line') }}</span>
    </UButton>

    <LazyLegalGuaranteeDialog
      v-if="dialog.mounted"
      v-model:open="dialog.open"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  line: "Η νόμιμη εγγύησή σου: τουλάχιστον 2 χρόνια"
en:
  line: "Your legal guarantee: at least 2 years"
</i18n>
