<template>
  <span
    class="
      inline-flex items-center gap-2 rounded-md border border-dashed
      border-accented px-3 py-2 text-sm text-muted
    "
  >
    <UIcon
      name="i-lucide-pencil"
      class="size-4 shrink-0"
    />
    <slot>{{ $t('builder_canvas.empty_element') }}</slot>
  </span>
</template>
