<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/User/Account/Favourites/Navbar')
</script>

<template>
  <!-- Two pages, so links: the one on screen carries NuxtLink's own
       `aria-current`. -->
  <nav
    :aria-label="t('label')"
    class="
      static z-10 w-auto border-b border-primary-500 bg-transparent px-0
      shadow-none
    "
  >
    <ul class="flex snap-x gap-4 overflow-x-auto">
      <li class="shrink-0">
        <Anchor
          :to="'account-favourites-products'"
          :aria-label="t('favourite.products')"
          :title="t('favourite.products')"
          class="
            block py-4 text-sm whitespace-nowrap text-primary-600 outline-none
          "
        >
          <span
            class="
              text-primary-950
              dark:text-primary-50
            "
          >
            {{ t('favourite.products') }}
          </span>
        </Anchor>
      </li>
      <li class="shrink-0">
        <Anchor
          :to="'account-favourites-posts'"
          :aria-label="t('favourite.posts')"
          :title="t('favourite.posts')"
          class="
            block py-4 text-sm whitespace-nowrap text-primary-600 outline-none
          "
        >
          <span
            class="
              text-primary-950
              dark:text-primary-50
            "
          >
            {{ t('favourite.posts') }}
          </span>
        </Anchor>
      </li>
    </ul>
  </nav>
</template>

<i18n lang="yaml">
el:
  label: Αγαπημένα
  favourite:
    products: Αγαπημένα Προϊόντα
    posts: Αγαπημένες Δημοσιεύσεις
en:
  label: Favourites
  favourite:
    products: Favourite Products
    posts: Favourite Posts
</i18n>
