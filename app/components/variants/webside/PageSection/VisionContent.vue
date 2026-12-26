<script lang="ts" setup>
import type { ButtonProps } from '@nuxt/ui'

const { t } = useStoreI18n('components/variants/webside/PageSection/VisionContent')
const localePath = useLocalePath()
const config = useRuntimeConfig()
const tenantStore = useTenantStore()

const storeName = computed(
  () => tenantStore.storeName || (config.public.appTitle as string),
)

const heroLinks = computed<ButtonProps[]>(() => [
  {
    label: t('vision.cta.about', { storeName: storeName.value }),
    to: localePath('about'),
    icon: 'i-heroicons-information-circle',
    color: 'neutral',
    variant: 'subtle',
  },
  {
    label: t('vision.cta.microlearning'),
    to: localePath('what-is-microlearning'),
    trailingIcon: 'i-heroicons-arrow-right',
  },
])

const lead = computed(() => t('vision.lead', { storeName: storeName.value }))

useSeoMeta({
  title: t('title'),
  description: () => composeMetaDescription([lead.value]),
})
useHead({
  title: t('title'),
})
</script>

<template>
  <div class="flex w-full flex-col">
    <UPageHero
      :title="t('title')"
      orientation="horizontal"
      reverse
      :links="heroLinks"
      :ui="{ container: `
        py-8
        sm:py-12
        lg:py-16
      ` }"
    >
      <template #description>
        {{ lead }}
      </template>

      <NuxtImg
        :src="tenantStore.logoLightUrl || '/img/pages/about-hero.png'"
        :width="960"
        :height="600"
        :alt="storeName"
        sizes="xs:320px sm:640px md:480px lg:480px xl:560px xxl:600px"
        loading="eager"
        quality="80"
        format="webp"
        :preload="{ fetchPriority: 'high' }"
        fetchpriority="high"
        class="h-auto w-full rounded-2xl shadow-xl ring ring-default"
      />
    </UPageHero>

    <section
      class="
        mx-auto mt-8 max-w-3xl space-y-5 text-base leading-relaxed
        text-primary-950
        sm:mt-12
        md:text-lg
        dark:text-primary-50
      "
    >
      <h2
        class="
          text-2xl font-bold text-balance
          md:text-3xl
        "
      >
        {{ t('vision.education.title') }}
      </h2>
      <p>
        {{ t('vision.education.p1') }}
      </p>
      <p>
        {{ t('vision.education.p2', { storeName }) }}
      </p>
    </section>

    <section
      class="
        mx-auto mt-10 max-w-3xl space-y-5 text-base leading-relaxed
        text-primary-950
        sm:mt-14
        md:text-lg
        dark:text-primary-50
      "
    >
      <h2
        class="
          text-2xl font-bold text-balance
          md:text-3xl
        "
      >
        {{ t('vision.community.title') }}
      </h2>
      <p>
        {{ t('vision.community.p1') }}
      </p>
    </section>

    <section
      class="
        mx-auto mt-10 max-w-3xl space-y-5 text-base leading-relaxed
        text-primary-950
        sm:mt-14
        md:text-lg
        dark:text-primary-50
      "
    >
      <h2
        class="
          text-2xl font-bold text-balance
          md:text-3xl
        "
      >
        {{ t('vision.shop.title') }}
      </h2>
      <p>
        {{ t('vision.shop.p1', { storeName }) }}
      </p>
      <p>
        {{ t('vision.shop.p2') }}
      </p>
    </section>

    <UCard
      variant="subtle"
      class="
        mx-auto mt-12 max-w-3xl
        sm:mt-16
      "
      :ui="{ body: `
        flex gap-4
        sm:gap-6
      ` }"
    >
      <UIcon
        name="i-heroicons-megaphone"
        class="
          size-7 shrink-0 text-primary
          sm:size-9
        "
      />
      <p
        class="
          text-base font-medium text-balance text-primary-950
          sm:text-lg
          dark:text-primary-50
        "
      >
        {{ t('vision.invitation') }}
      </p>
    </UCard>
  </div>
</template>

<i18n lang="yaml">
el:
  title: Όραμα
  vision:
    lead: >-
      Στο {storeName}, οραματιζόμαστε έναν κόσμο όπου όλοι θα αξιοποιούν τη δύναμη
      της τεχνολογίας με αυτοπεποίθηση και ασφάλεια. Αποστολή μας είναι να
      καλλιεργήσουμε μια κουλτούρα ψηφιακού αλφαβητισμού και διαδικτυακής
      ασφάλειας σε μια εποχή όπου η τεχνολογία διαπερνά κάθε πτυχή της ζωής μας.
    education:
      title: Εκπαίδευση για όλους
      p1: >-
        Πιστεύουμε ότι η εκπαίδευση είναι ο ακρογωνιαίος λίθος της ενδυνάμωσης. Μέσω της
        προσέγγισής μας αναλύουμε πολύπλοκες τεχνολογικές έννοιες σε εύπεπτες δόσεις
        περιεχομένου, διασφαλίζοντας ότι η μάθηση είναι προσβάσιμη και ελκυστική για
        όλους.
      p2: >-
        Είτε είσαι αρχάριος που περιηγείται στο ψηφιακό τοπίο είτε έμπειρος λάτρης της
        τεχνολογίας, το {storeName} σου παρέχει τα εργαλεία και τις γνώσεις για να
        ευδοκιμήσετις στο διαρκώς εξελισσόμενο τεχνολογικό οικοσύστημα.
    community:
      title: Μια κοινότητα που προστατεύει
      p1: >-
        Το όραμά μας εκτείνεται πέρα από την απλή εκπαίδευση. Προσπαθούμε να
        καλλιεργήσουμε μια κοινότητα όπου τα άτομα όχι μόνο κατανοούν τη σημασία της
        διαδικτυακής ασφάλειας, αλλά και συμβάλλουν ενεργά στη διαμόρφωση ενός
        ασφαλέστερου ψηφιακού περιβάλλοντος για όλους. Εξοπλίζοντας τους χρήστες μας με
        πρακτικές γνώσεις, βέλτιστες πρακτικές και συμβουλές ειδικών, τους δίνουμε τη
        δυνατότητα να προστατεύουν το ψηφιακό τους αποτύπωμα και να περιηγούνται στο
        ψηφιακό πεδίο με αυτοπεποίθηση.
    shop:
      title: Πέρα από την εκπαίδευση
      p1: >-
        Επιπλέον, το {storeName} δεν είναι απλώς μια πλατφόρμα εκμάθησης- είναι μια πύλη
        προς μια επιμελημένη επιλογή προϊόντων τεχνολογίας αιχμής.
      p2: >-
        Το ηλεκτρονικό μας κατάστημα θα προσφέρει μια επιλεγμένη ποικιλία από gadgets
        και εργαλεία που έχουν σχεδιαστεί για να βελτιώνουν την ψηφιακή σας εμπειρία και
        να συμπληρώνουν το μαθησιακό σας ταξίδι.
    invitation: >-
      Ελάτε μαζί μας στην αποστολή μας να απομυθοποιήσουμε την τεχνολογία, να
      προωθήσουμε την ασφάλεια στο διαδίκτυο και να ανοίξουμε το δρόμο για ένα πιο
      έξυπνο, πιο συνδεδεμένο και ασφαλές μέλλον.
    cta:
      about: Τι είναι το {storeName}
      microlearning: Τι είναι το Microlearning
en:
  title: Vision
  vision:
    lead: >-
      At {storeName}, we envision a world where everyone harnesses the power of
      technology with confidence and safety. Our mission is to cultivate a
      culture of digital literacy and online security in an era where
      technology touches every aspect of our lives.
    education:
      title: Education for everyone
      p1: >-
        We believe that education is the cornerstone of empowerment. We break complex
        technological ideas down into bite-sized content, so that learning is accessible
        and engaging for everyone.
      p2: >-
        Whether you are a beginner finding your way around the digital world or an
        experienced technology enthusiast, {storeName} gives you the tools and the
        knowledge to thrive in an ever-changing technological ecosystem.
    community:
      title: A community that protects
      p1: >-
        Our vision goes beyond education alone. We strive to build a community where
        people not only understand why online safety matters, but also help to create a
        safer digital environment for everyone. We give our users practical knowledge,
        best practices and expert advice, so that they can protect their digital
        footprint and explore the digital world with confidence.
    shop:
      title: Beyond education
      p1: >-
        {storeName} is also more than a learning platform: it is a gateway to a curated
        selection of cutting-edge technology products.
      p2: >-
        Our online shop will offer a hand-picked range of gadgets and tools designed to
        improve your digital experience and complement your learning journey.
    invitation: >-
      Join us in our mission to demystify technology, promote online safety and pave the
      way for a smarter, more connected and safer future.
    cta:
      about: What is {storeName}
      microlearning: What is Microlearning
</i18n>
