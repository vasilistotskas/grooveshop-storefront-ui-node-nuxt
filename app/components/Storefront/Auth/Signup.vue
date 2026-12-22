<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Auth/Signup')

useSeoMeta({
  title: t('seo_title'),
})

// The welcome bonus is promised only where the store gives one.
const welcomeBonus = useWelcomeBonus()
</script>

<template>
  <AuthPanel
    :title="t('title')"
    :lead="welcomeBonus ? t('lead_bonus') : t('lead')"
  >
    <AccountSignupReferralNote />
    <AccountSignupForm />
  </AuthPanel>
</template>

<i18n lang="yaml">
el:
  seo_title: Εγγραφή
  title: Δημιούργησε λογαριασμό
  lead: Δωρεάν, και θέλει ένα λεπτό.
  lead_bonus: Δωρεάν, θέλει ένα λεπτό, και η πρώτη σου παραγγελία κερδίζει μπόνους καλωσορίσματος.
en:
  seo_title: Sign up
  title: Create your account
  lead: Free, and takes a minute.
  lead_bonus: Free, takes a minute, and your first order earns a welcome bonus.
</i18n>
