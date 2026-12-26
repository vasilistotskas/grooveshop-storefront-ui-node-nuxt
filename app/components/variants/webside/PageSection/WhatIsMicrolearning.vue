<script lang="ts" setup>
import type { ButtonProps } from '@nuxt/ui'

const { t } = useStoreI18n('components/variants/webside/PageSection/WhatIsMicrolearning')
const localePath = useLocalePath()

const heroLinks = computed<ButtonProps[]>(() => [
  {
    label: t('microlearning.cta.why'),
    to: localePath('why-microlearning'),
    trailingIcon: 'i-heroicons-arrow-right',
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
      :title="t('microlearning.what')"
      orientation="horizontal"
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
        </div>
      </template>

      <!-- `format` is chosen per picture, by measuring: `NuxtImg` ignores the
           `image.format` list and IPX keeps the source's PNG. WebP is 40%
           smaller here (23,616 B to 14,102 B) but 27% and 87% LARGER for
           pictures 2 and 3 (flat colour compresses better as PNG), which
           keep their PNG. -->
      <NuxtImg
        src="/img/pages/what-is-microlearning1.png"
        :width="960"
        :height="680"
        :alt="t('microlearning.what_alt_1')"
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
      :title="t('microlearning.section_curve.title')"
      orientation="horizontal"
      reverse
      :ui="{ container: `
        py-8
        sm:py-12
        lg:py-16
      ` }"
    >
      <template #description>
        <div class="space-y-4">
          <p>
            {{ t('microlearning.section_curve.p1') }}
          </p>
          <p>
            {{ t('microlearning.section_curve.p2') }}
          </p>
          <p>
            {{ t('microlearning.section_curve.p3') }}
          </p>
        </div>
      </template>

      <NuxtImg
        src="/img/pages/what-is-microlearning2.png"
        :width="960"
        :height="860"
        :alt="t('microlearning.what_alt_2')"
        sizes="xs:320px sm:640px md:480px lg:480px xl:560px xxl:600px"
        loading="lazy"
        quality="80"
        class="h-auto w-full rounded-2xl shadow-xl ring ring-default"
      />
    </UPageSection>

    <UPageSection
      :title="t('microlearning.section_content.title')"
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
            {{ t('microlearning.section_content.p1') }}
          </p>
          <p>
            {{ t('microlearning.section_content.p2') }}
          </p>
          <p>
            {{ t('microlearning.section_content.p3') }}
          </p>
          <p>
            {{ t('microlearning.section_content.p4') }}
          </p>
        </div>
      </template>

      <NuxtImg
        src="/img/pages/what-is-microlearning3.png"
        :width="960"
        :height="860"
        :alt="t('microlearning.what_alt_3')"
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
    seo_title: "Τι είναι το Microlearning: Ο πλήρης οδηγός"
    seo_description: "Τι είναι το microlearning: το μοντέλο μάθησης σε σύντομες ενότητες, η θεωρία της καμπύλης λήθης πίσω από αυτό και τι είναι το microcontent."
    what: Τι είναι το Microlearning
    what_alt_1: Εκπαιδευόμενος αξιοποιεί microlearning σε φορητή συσκευή
    what_alt_2: Η καμπύλη λήθης του Ebbinghaus και το microlearning
    what_alt_3: Παραδείγματα microcontent — βίντεο, εικόνες και άρθρα
    section_curve:
      title: Η θεωρία πίσω από το μοντέλο
      p1: >-
        Το microlearning, βασίζεται στη θεωρία της «καμπύλης λήθης» (forgetting curve),
        η οποία σύμφωνα με τον Hermann Ebbinghaus, είναι μια γραφική αναπαράσταση της
        μείωσης της διατήρησης της μνήμης με την πάροδο του χρόνου. Η καμπύλη δείχνει
        ότι τείνουμε να ξεχνάμε γρήγορα τις νέες πληροφορίες αμέσως μετά την αποκόμισή
        τους, εκτός αν επανεξετάζουμε και εξασκούμε ενεργά τις πληροφορίες αυτές.
      p2: >-
        Ο ρυθμός της λήθης ποικίλλει ανάλογα με τον τύπο της πληροφορίας, αλλά γενικά
        διαπιστώνεται ότι τα περισσότερα ξεχνιούνται τις πρώτες ημέρες μετά τη μάθηση
        και ο ρυθμός της λήθης επιβραδύνεται με την πάροδο του χρόνου.
      p3: >-
        Tο microlearning είναι ένας νέος ερευνητικός τομέας που αποσκοπεί στη διερεύνηση
        νέων τρόπων ανταπόκρισης στην αυξανόμενη ανάγκη για δια βίου μάθηση ή μάθηση
        κατά παραγγελία των μελών της κοινωνίας, όπως οι εργαζόμενοι, οι gamers, μαθητές
        κ.α. Βασίζεται στην ιδέα της ανάπτυξης μικρών τμημάτων μαθησιακού περιεχομένου
        (microcontent) και ευέλικτων τεχνολογιών που μπορούν να επιτρέψουν στους
        εκπαιδευόμενους να έχουν ευκολότερη πρόσβαση σε αυτά σε συγκεκριμένες στιγμές
        και συνθήκες της ημέρας, για παράδειγμα κατά τη διάρκεια του χρόνου διαλείμματος
        ή εν κινήσει.
    section_content:
      title: Τι είναι το microcontent
      p1: >-
        Όπως αναφέρθηκε και παραπάνω, το microlearning βασίζεται στη διανομή μικρών
        δόσεων πληροφορίας και περιεχομένου, γνωστών ως «microcontent». Το microcontent
        μπορεί να λάβει πολλές μορφές, όπως βίντεο μικρής διάρκειας, εικόνες, GIF και
        αναρτήσεις στα μέσα κοινωνικής δικτύωσης. Ο στόχος του μικροπεριεχομένου είναι
        να παρέχει μικρά, εστιασμένα κομμάτια πληροφοριών που είναι εύκολα καταναλώσιμα
        και κοινοποιήσιμα από τους χρήστες.
      p2: >-
        Ένα από τα βασικά πλεονεκτήματα του μικροπεριεχομένου είναι η ικανότητά του να
        αιχμαλωτίζει και να διατηρεί την προσοχή των εκπαιδευομένων. Καθώς η διάρκεια
        της προσοχής γίνεται όλο και μικρότερη (attention span), οι εκπαιδευόμενοι
        μπορεί να είναι πιο πιθανό να ασχοληθούν με περιεχόμενο που είναι σύντομο και
        περιεκτικό. Το μικροπεριεχόμενο μπορεί επίσης να κοινοποιηθεί εύκολα σε
        πλατφόρμες κοινωνικής δικτύωσης, επιτρέποντας την ευρύτερη διάδοση και εμπλοκή
        σε αυτό.
      p3: >-
        Παραδείγματα μικροπεριεχομένου είναι τα, podcasts, τα blogposts, σελίδες wiki,
        μηνύματα κειμένου, αναρτήσεις στα Social Media, ή άλλοι ψηφιακοί πόροι που
        αποτελούνται από σύνθετα ηχητικά, οπτικά και λεκτικά στοιχεία, τα οποία συνήθως
        δημιουργούνται, δημοσιεύονται και διαμοιράζονται στο διαδίκτυο.
      p4: >-
        Τα παραπάνω παραδείγματα μικροπεριεχομένου είναι σχεδιασμένα έτσι ώστε να
        ανταποκρίνονται στις απαιτήσεις του σύγχρονου χρήστη με μικρό εύρος προσοχής.
        Μέσω του microcontent, oι δημιουργοί περιεχομένου προσπαθούν να καταφέρουν να
        κερδίσουν την προσοχή των χρηστών σε περίοδο χρόνου μικρότερη από ό,τι θα
        χρειαζόταν για να διαβάσουν ένα μακροσκελές άρθρο ή να παρακολουθήσουν ένα
        βίντεο μεγάλης διάρκειας.
    intro:
      p1: >-
        To «microlearning» είναι ένα μοντέλο μάθησης που περιλαμβάνει την παροχή
        περιεχομένου σε μικρές δόσεις πληροφορίας (microcontent). Είναι σχεδιασμένο ώστε
        να είναι εύκολα καταναλώσιμο και διατηρήσιμο στη μνήμη του χρήστη (memory
        retention), επιτρέποντας στους εκπαιδευόμενους να εστιάζουν σε μια συγκεκριμένη
        έννοια ή δεξιότητα κάθε φορά. Αυτό μπορεί να γίνει μέσω διαφόρων μέσων, όπως
        βίντεο, διαδραστικά κουίζ και σύντομα άρθρα.
      p2: >-
        Χρησιμοποιείται συχνά ως συμπλήρωμα των παραδοσιακών μορφών μάθησης, προκειμένου
        να βελτιωθεί η διατήρηση της πληροφορίας (memory retention) στη μνήμη του
        χρήστη. Το συγκεκριμένο μοντέλο είναι προσαρμοσμένο στις ανάγκες πολυάσχολων
        χρηστών με μικρή διάρκεια προσοχής (attention span) και περιορισμένο διαθέσιμο
        χρόνο για αποκόμιση πληροφορίας, με κύριο χαρακτηριστικό την ευελιξία χώρου και
        χρόνου που δίνεται στον χρήστη, δίνοντάς του τη δυνατότητα να αποκομίσει την
        πληροφορία σε χρόνο και τόπο που ταιριάζει με ένα πολυάσχολο πρόγραμμα.
    cta:
      why: Γιατί Microlearning
en:
  microlearning:
    title: Microlearning
    seo_title: "What is Microlearning: The complete guide"
    seo_description: "What microlearning is: learning in short modules, the forgetting curve theory behind it, and what microcontent is."
    what: What is Microlearning
    what_alt_1: Learner using microlearning on a mobile device
    what_alt_2: Ebbinghaus's forgetting curve and microlearning
    what_alt_3: Examples of microcontent — videos, images, and articles
    section_curve:
      title: The theory behind the model
      p1: >-
        Microlearning builds on the theory of the “forgetting curve”. Described by
        Hermann Ebbinghaus, the curve is a graph of how memory fades over time. It shows
        that we tend to forget new information soon after we learn it, unless we
        actively review and practise it.
      p2: >-
        How fast we forget depends on the type of information, but in general most of it
        is lost in the first few days after learning, and the rate of forgetting then
        slows down over time.
      p3: >-
        Microlearning is a new field of research. It explores new ways to meet the
        growing need for lifelong and on-demand learning among people such as employees,
        gamers and students. The idea is to develop small pieces of learning content
        (microcontent) and flexible technologies that make them easier to reach at
        particular moments of the day, for example during a break or on the move.
    section_content:
      title: What is microcontent
      p1: >-
        As mentioned above, microlearning is based on sharing small doses of information
        and content, known as “microcontent”. Microcontent comes in many forms, such as
        short videos, images, GIFs and social media posts. Its aim is to offer small,
        focused pieces of information that are easy to take in and to share.
      p2: >-
        One of the main advantages of microcontent is its ability to capture and hold
        learners’ attention. As attention spans get shorter, learners may be more likely
        to engage with content that is brief and to the point. Microcontent is also easy
        to share on social media, so it can reach more people and draw them in.
      p3: >-
        Examples of microcontent include podcasts, blog posts, wiki pages, text
        messages, social media posts and other digital resources that combine audio,
        visual and verbal elements and are usually created, published and shared online.
      p4: >-
        All of these are designed for today’s users and their short attention spans.
        With microcontent, creators try to win people’s attention in less time than it
        would take to read a long article or watch a long video.
    intro:
      p1: >-
        Microlearning is a way of learning that delivers content in small doses of
        information, known as microcontent. It is designed to be easy to take in and
        easy to remember, so that learners can focus on one idea or skill at a time. It
        can use many formats, such as videos, interactive quizzes and short articles.
      p2: >-
        It is often used alongside traditional forms of learning to help people retain
        what they learn. It suits busy people with a short attention span and little
        time to spare. Its main strength is flexibility: you choose when and where to
        learn, in a way that fits a full schedule.
    cta:
      why: Why Microlearning
</i18n>
