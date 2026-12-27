<script lang="ts" setup>
const config = useRuntimeConfig()
const tenantStore = useTenantStore()

const appTitle = computed(() => tenantStore.storeName || (config.public.appTitle as string))
</script>

<template>
  <div class="relative container mx-auto">
    <ChromeSkipLink />
    <div
      class="
        mt-8 grid items-center justify-center
        md:mt-12
      "
    >
      <Anchor
        :aria-label="appTitle"
        class="
          flex items-center gap-2 overflow-hidden text-base font-bold
          md:w-auto
        "
        to="index"
      >
        <TenantLogo
          :width="145"
          :height="40"
          img-class="object-center"
        />
        <span class="sr-only">{{ appTitle }}</span>
      </Anchor>
    </div>
    <main id="main-content">
      <section class="flex w-full flex-1 flex-col">
        <StorefrontAuthPage>
          <slot />
        </StorefrontAuthPage>
      </section>
    </main>
    <!-- No site footer here: the cookie settings, which the banner says are
         at the bottom of every page, come after the form and the store's sections. -->
    <footer class="flex justify-center">
      <CookieSettingsButton
        class="
          my-6 flex min-h-11 items-center text-sm text-muted underline
          underline-offset-4
          hover:text-default
        "
      />
    </footer>
  </div>
</template>
