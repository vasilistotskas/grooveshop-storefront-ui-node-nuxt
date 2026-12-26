<script lang="ts" setup>
import type { ButtonProps, PageFeatureProps } from '@nuxt/ui'

const { t } = useStoreI18n('components/variants/webside/PageSection/WhyMicrolearning')
const localePath = useLocalePath()

const heroLinks = computed<ButtonProps[]>(() => [
  {
    label: t('microlearning.cta.what'),
    to: localePath('what-is-microlearning'),
    color: 'neutral',
    variant: 'subtle',
    trailingIcon: 'i-heroicons-arrow-right',
  },
])

const reasons = computed<PageFeatureProps[]>(() => [
  {
    icon: 'i-heroicons-clock',
    title: t('microlearning.reasons.time.title'),
    description: t('microlearning.reasons.time.description'),
  },
  {
    icon: 'i-heroicons-device-phone-mobile',
    title: t('microlearning.reasons.flexible.title'),
    description: t('microlearning.reasons.flexible.description'),
  },
  {
    icon: 'i-heroicons-sparkles',
    title: t('microlearning.reasons.interactive.title'),
    description: t('microlearning.reasons.interactive.description'),
  },
])

useSeoMeta({
  title: t('microlearning.seo_title'),
  description: t('microlearning.seo_description'),
})
useHead({
  title: t('microlearning.seo_title'),
})
</script>

<template>
  <div class="flex w-full flex-col">
    <UPageHero
      :title="t('microlearning.why')"
      orientation="horizontal"
      reverse
      :links="heroLinks"
      :ui="{ title: 'text-[clamp(1.875rem,10vw,3rem)]/none', container: `
        py-8
        sm:py-12
        lg:py-16
      ` }"
    >
      <template #headline>
        <span class="text-sm font-medium">{{ t('microlearning.title') }}</span>
      </template>
      <template #description>
        <div class="space-y-4">
          <p>
            {{ t('microlearning.intro.p1') }}
          </p>
          <p>
            {{ t('microlearning.intro.p2') }}
          </p>
          <p>
            {{ t('microlearning.intro.p3') }}
          </p>
        </div>
      </template>

      <!-- `format` is chosen per picture, by measuring (see
           WhatIsMicrolearning): WebP is 17% and 11% smaller for pictures
           1 and 2, the same size for picture 3, which keeps its PNG. -->
      <NuxtImg
        src="/img/pages/why-microlearning1.png"
        :width="960"
        :height="960"
        :alt="t('microlearning.why_alt_1')"
        :modifiers="{ position: 'entropy' }"
        sizes="xs:320px sm:640px md:480px lg:480px xl:560px xxl:600px"
        loading="eager"
        quality="80"
        format="webp"
        :preload="{ fetchPriority: 'high' }"
        fetchpriority="high"
        class="h-auto w-full rounded-2xl shadow-xl ring ring-default"
      />
    </UPageHero>

    <UPageSection
      :headline="t('microlearning.reasons.headline')"
      :title="t('microlearning.reasons.title')"
      :description="t('microlearning.reasons.description')"
      :features="reasons"
      class="border-t border-default"
    />

    <UPageSection
      :title="t('microlearning.flexible.title')"
      orientation="horizontal"
      :ui="{ container: `
        border-t border-default py-8
        sm:py-12
        lg:py-16
      ` }"
    >
      <template #description>
        <div class="space-y-4">
          <p>
            {{ t('microlearning.flexible.p1') }}
          </p>
          <p>
            {{ t('microlearning.flexible.p2') }}
          </p>
          <p>
            {{ t('microlearning.flexible.p3') }}
          </p>
          <p>
            {{ t('microlearning.flexible.p4') }}
          </p>
        </div>
      </template>

      <NuxtImg
        src="/img/pages/why-microlearning2.png"
        :width="960"
        :height="600"
        :alt="t('microlearning.why_alt_2')"
        :modifiers="{ position: 'entropy' }"
        sizes="xs:320px sm:640px md:480px lg:480px xl:560px xxl:600px"
        loading="lazy"
        quality="80"
        format="webp"
        class="h-auto w-full rounded-2xl shadow-xl ring ring-default"
      />
    </UPageSection>

    <UPageSection
      :title="t('microlearning.attention.title')"
      orientation="horizontal"
      reverse
      :ui="{ container: `
        border-t border-default py-8
        sm:py-12
        lg:py-16
      ` }"
    >
      <template #description>
        <div class="space-y-4">
          <p>
            {{ t('microlearning.attention.p1') }}
          </p>
          <p>
            {{ t('microlearning.attention.p2') }}
          </p>
        </div>
      </template>

      <NuxtImg
        src="/img/pages/why-microlearning3.png"
        :width="960"
        :height="700"
        :alt="t('microlearning.why_alt_3')"
        :modifiers="{ position: 'entropy' }"
        sizes="xs:320px sm:640px md:480px lg:480px xl:560px xxl:600px"
        loading="lazy"
        quality="80"
        class="h-auto w-full rounded-2xl shadow-xl ring ring-default"
      />
    </UPageSection>
  </div>
</template>

<i18n lang="yaml">
el:
  microlearning:
    title: Microlearning
    # Distinct from the sibling page: both used `title` for the
    # document title, so /what-is-microlearning and
    # /why-microlearning shipped the identical "Microlearning |
    # Webside". `title` still labels the in-page chip.
    seo_title: "Γιατί Microlearning: Τα πλεονεκτήματα"
    seo_description: "Γιατί λειτουργεί το microlearning: σχεδιασμένο για λιγοστό χρόνο, με ευέλικτη πρόσβαση και διαδραστικό περιεχόμενο που αυξάνει τη συγκράτηση."
    why: Γιατί Microlearning
    why_alt_1: Σύγχρονος χρήστης σε ψηφιακό περιβάλλον γεμάτο αποσπάσεις
    why_alt_2: Ευέλικτη εκπαίδευση οπουδήποτε και οποτεδήποτε
    why_alt_3: Αυξημένη συγκράτηση γνώσεων μέσω microlearning
    reasons:
      headline: Τα πλεονεκτήματα
      title: Γιατί λειτουργεί το microlearning
      description: Τρεις βασικοί λόγοι που το συγκεκριμένο μοντέλο ταιριάζει στις απαιτήσεις του σύγχρονου κοινού.
      time:
        title: Λιγοστός χρόνος
        description: Σχεδιασμένο για πολυάσχολους χρήστες που μαθαίνουν σε μικρά διαλείμματα της ημέρας.
      flexible:
        title: Ευέλικτη πρόσβαση
        description: Περιεχόμενο διαθέσιμο όπου και όποτε ταιριάζει στο πρόγραμμα του χρήστη.
      interactive:
        title: Διαδραστικό
        description: Παιχνιδοποίηση και διαδραστικότητα ενισχύουν τη συμμετοχή και τη συγκράτηση.
    flexible:
      title: Ευελιξία και παιχνιδοποίηση
      p1: >-
        Ο ευέλικτος και προσαρμοσμένος σχεδιασμός ανάλογων εκπαιδευτικών ενοτήτων,
        επιτρέπει το συγκεκριμένο κοινό να απορροφήσει το παρεχόμενο περιεχόμενο εύκολα
        και γρήγορα, όπου και όποτε αυτό επιθυμεί.
      p2: >-
        Επιπροσθέτως, τα στοιχεία που προκύπτουν από τον σχεδιασμό μίας εκπαιδευτικής
        ενότητας microlearning, μέσω της διαδραστικότητας και της παιχνιδοποίησης του
        γραφικού περιβάλλοντος, αποτελούν ένα ακόμα κίνητρο και αρωγή προς το κοινό,
        ώστε να προβούν αποκόμιση γνώσεων διαμέσου αυτού του μοντέλου.
      p3: >-
        Οι παραδοσιακοί μέθοδοι ηλεκτρονικής μάθησης όπως τα μακροσκελή βίντεο και
        εκπαιδευτικές ενότητες που απαιτούν εβδομάδες ή μήνες για ολοκλήρωση, μπορούν
        εύκολα να δυσχεράνουν οποιαδήποτε εκπαιδευτική διαδικασία. Διανύοντας τον αιώνα
        της πιο ραγδαίας τεχνολογικής ανάπτυξης και συνεπώς των ψηφιακών μέσων, γίνεται
        έυκολα αντιληπτό ότι οι άνθρωποι ξοδεύουν ολοένα και περισσότερο χρόνο από τη
        μέρα τους στις ηλεκτρονικές τους συσκευές, κάτι που συνεπάγεται με πληθώρα
        ψηφιακών αποσπάσεων προσοχής όπως οι διαφημίσεις, συνεχώς εναλλασσόμενο
        περιεχόμενο κ.α.
      p4: >-
        Για αυτόν ακριβώς το λόγο, οι παραδοσιακοί μέθοδοι ηλεκτρονικής μάθησης χάνουν
        την ευχριστία τους, μέρα με τη μέρα ακόμα περισσότερο.
    attention:
      title: Συγκράτηση σε λιγοστό χρόνο
      p1: >-
        Ένας σύγχρονος μέσος χρήστης του διαδικτύου, διαθέτει περιορισμένο χρόνο για
        ηλεκτρονική αποκίμιση πληροφορίας και επιθυμεί να έχει πρόσβαση σε αυτήν με το
        πιο εύκολο και γρήγορο τρόπο προσπαθώντας να αποκομίσει όσο το δυνατό μεγαλύτερη
        πληροφορία κατά τον λιγοστό χρόνο που ξοδέυει κατά τη διάρκεια της ημέρας του
        για αποκόμιση γνώσεων.
      p2: >-
        Εκμεταλέυοντας την συγκεκριμένη κατάσταση, το microlearning εστιάζει στην
        οργάνωση των εκπαιδευτικών ενοτήτων με τέτοιο τρόπο, με τον οποίο η παρεχόμενη
        πληροφορία θα μπορεί να απορροφηθεί και να παραμείνει στη μνήμη του χρήστη, για
        το μεγαλύτερο δυνατό χρονικό διάστημα. Μία από τις πιο βασικές τεχνικές, είναι η
        παροχή ερωτήσεων στον χρήστη κατά τη διάρκεια ενασχόλησης με μία ενότητα.
    intro:
      p1: >-
        Είναι γεγονός το ότι ζούμε σε έναν κόσμο που είναι σε μεγάλο βαθμό βυθισμένος
        στην ψηφιακή τεχνολογία. Η σύγχρονη καθημερινότητα ενέχει πολλές αποσπάσεις οι
        οποίες μπορούν πολύ εύκολα να μειώσουν το εύρος προσοχής και συνεπώς μπορούν
        κάλλιστα να δυσχεράνουν οποιαδήποτε διαδικασία εκμάθησης ή αποκόμισης γνώσεων.
      p2: >-
        Το microlearning και το microcontent είναι ιδιαίτερα χρήσιμα και αποδοτικά για
        χρήστες με μικρό εύρος προσοχής για διάφορους λόγους. H συχνή έκθεση σε μικρές
        και συνοπτικές ενότητες αυξάνει την κατανόηση και την απορρόφηση των πληροφοριών
        από τους χρήστες. Το microlearning και συνεπώς το microcontent μπορεί να
        βοηθήσει στην αποφυγή της αποπλάνησης και της απόσπασης της προσοχής του χρήστη,
        καθώς παρέχει συνοπτικές και σαφείς πληροφορίες.
      p3: >-
        Tο microlearning αποτελεί ένα μοντέλο, κομμένο και ραμμένο στα μέτρα πολυάσχολων
        ατόμων με μικρό διαθέσιμο χρόνο για εκμάθηση και μικρό εύρος προσοχής.
    cta:
      what: Τι είναι το Microlearning
en:
  microlearning:
    title: Microlearning
    seo_title: "Why Microlearning: The benefits"
    seo_description: "Why microlearning works: built for limited time, with flexible access and interactive content that improves retention."
    why: Why Microlearning
    why_alt_1: Modern user in a distraction-filled digital environment
    why_alt_2: Flexible learning anywhere and anytime
    why_alt_3: Higher knowledge retention through microlearning
    reasons:
      headline: The benefits
      title: Why microlearning works
      description: Three key reasons this model fits the demands of today's audience.
      time:
        title: Limited time
        description: Designed for busy people who learn in short breaks throughout the day.
      flexible:
        title: Flexible access
        description: Content available wherever and whenever it fits the learner's schedule.
      interactive:
        title: Interactive
        description: Gamification and interactivity boost engagement and retention.
    flexible:
      title: Flexibility and gamification
      p1: >-
        Learning modules with a flexible, adaptable design let this audience absorb the
        content quickly and easily, wherever and whenever they like.
      p2: >-
        The interactivity and gamification that are designed into a microlearning module
        also motivate and support people to learn in this way.
      p3: >-
        Traditional e-learning methods, such as long videos and modules that take weeks
        or months to complete, can easily get in the way of learning. In an age of rapid
        progress in technology, and therefore in digital media, it is easy to see that
        people spend more and more of their day on their devices. That brings plenty of
        digital distractions, such as adverts and constantly changing content.
      p4: >-
        This is exactly why traditional e-learning methods become less enjoyable with
        each passing day.
    attention:
      title: Retention in limited time
      p1: >-
        The average internet user today has limited time to take in information online.
        They want to reach it as quickly and easily as possible, and to learn as much as
        they can in the little time they set aside each day.
      p2: >-
        Microlearning makes the most of this by organising learning modules so that the
        information is absorbed and stays in the memory for as long as possible. One of
        its key techniques is to ask the user questions while they work through a
        module.
    intro:
      p1: >-
        We live in a world that is largely immersed in digital technology. Modern life
        is full of distractions that can easily shorten our attention span and make any
        kind of learning harder.
      p2: >-
        Microlearning and microcontent are especially useful and effective for people
        with a short attention span, for several reasons. Regular exposure to short,
        concise modules helps people understand and absorb information better. Because
        the information is brief and clear, it can also help them stay focused and avoid
        distractions.
      p3: >-
        Microlearning is tailor-made for busy people with little time to learn and a
        short attention span.
    cta:
      what: What is Microlearning
</i18n>
