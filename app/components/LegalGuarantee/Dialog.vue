<script setup lang="ts">
/**
 * The EU notice of the legal guarantee, opened by
 * `LegalGuarantee/Reminder.vue`.
 *
 * The notice is the Commission's own file, shown whole on its white ground in
 * both colour modes. An A4 page scaled to a phone is too small to read, so its
 * whole text follows as text, word for word
 * (`test/unit/app/utils/legalGuarantee.spec.ts` holds the two together).
 */
const open = defineModel<boolean>('open', { required: true })

const { t, locale } = useStoreI18n('components/LegalGuarantee/Dialog')
const { isMobile } = useDevice()
const notice = computed(() => LEGAL_GUARANTEE_NOTICES[locale.value])
const textHeadingId = useId()
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('title')"
    :description="t('description')"
    :fullscreen="isMobile"
    :ui="{
      ...DIALOG_UI,
      content: isMobile ? '' : `
        ${DIALOG_UI.content}
        max-w-2xl
      `,
      description: 'sr-only',
    }"
  >
    <template #body>
      <div class="flex flex-col gap-5">
        <NuxtImg
          provider="none"
          :src="notice.file"
          :width="LEGAL_GUARANTEE_NOTICE_SIZE.width"
          :height="LEGAL_GUARANTEE_NOTICE_SIZE.height"
          :alt="t('image_alt')"
          class="mx-auto h-auto w-full max-w-[595px] bg-white"
        />

        <ULink
          :to="notice.url"
          external
          target="_blank"
          rel="noopener noreferrer"
          class="
            self-center py-2 text-center text-sm wrap-anywhere text-default
            underline underline-offset-4
          "
        >
          {{ t('address') }}
          <span class="sr-only">({{ t('new_tab') }})</span>
        </ULink>

        <section
          :aria-labelledby="textHeadingId"
          class="flex flex-col gap-3 text-sm text-default"
        >
          <h3
            :id="textHeadingId"
            class="text-base font-bold text-highlighted"
          >
            {{ t('text_heading') }}
          </h3>
          <p class="font-semibold text-highlighted">
            {{ t('claim') }}
          </p>
          <p>{{ t('rights') }}</p>
          <ul class="list-disc ps-5">
            <li>{{ t('not_as_described') }}</li>
            <li>{{ t('not_working') }}</li>
          </ul>
          <p>{{ t('liable') }}</p>
          <ul class="list-disc ps-5">
            <li>{{ t('remedy_repair') }}</li>
            <li>{{ t('remedy_reduction') }}</li>
          </ul>
          <h4 class="font-semibold text-highlighted">
            {{ t('what_to_do') }}
          </h4>
          <ol class="list-decimal ps-5">
            <li>{{ t('step_contact') }}</li>
            <li>{{ t('step_proof') }}</li>
          </ol>
          <p>{{ t('longer') }}</p>
          <p>{{ t('more_information') }}</p>
          <p>{{ t('commercial') }}</p>
        </section>
      </div>
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  title: "Νόμιμη εγγύηση"
  description: "Η εναρμονισμένη ανακοίνωση της Ευρωπαϊκής Ένωσης και το κείμενό της."
  image_alt: "Η εναρμονισμένη ανακοίνωση της ΕΕ για τη νόμιμη εγγύηση. Το πλήρες κείμενό της ακολουθεί."
  new_tab: "ανοίγει σε νέα καρτέλα"
  text_heading: "Το κείμενο της ανακοίνωσης"
  claim: "Ελάχιστη νόμιμη εγγύηση δύο ετών για τα αγαθά που πωλούνται στην Ευρωπαϊκή Ένωση."
  rights: "Οι καταναλωτές μπορούν να ασκήσουν τα δικαιώματά τους βάσει της νόμιμης εγγύησης συμμόρφωσης, για παράδειγμα εάν τα αγαθά:"
  not_as_described: "δεν ανταποκρίνονται στην περιγραφή·"
  not_working: "δεν λειτουργούν όπως προβλέπεται."
  liable: "Οι πωλητές ευθύνονται για κάθε έλλειψη συμμόρφωσης που υφίσταται κατά την παράδοση των αγαθών και καθίσταται εμφανής εντός της περιόδου της νόμιμης εγγύησης. Οι πωλητές σε τέτοιες περιπτώσεις υποχρεούνται να προσφέρουν:"
  remedy_repair: "δωρεάν επισκευή ή δωρεάν αντικατάσταση·"
  remedy_reduction: "σε ορισμένες περιπτώσεις, μείωση του τιμήματος ή πλήρη επιστροφή του τιμήματος."
  what_to_do: "Τι πρέπει να κάνετε εάν παραλάβετε μη συμμορφούμενα αγαθά:"
  step_contact: "επικοινωνήστε με τον πωλητή το συντομότερο δυνατόν για να αναφέρετε το πρόβλημα·"
  step_proof: "προσκομίστε παραστατικό αγοράς, όπως απόδειξη, τιμολόγιο ή αντίγραφο κίνησης τραπεζικού λογαριασμού."
  longer: "Ορισμένες χώρες έχουν πιο μακρά περίοδο νόμιμης εγγύησης. Για τα μεταχειρισμένα αγαθά μπορεί να προβλέπεται συντομότερη περίοδος, αλλά όχι μικρότερη του ενός έτους."
  more_information: "Για περισσότερες πληροφορίες σχετικά με τα δικαιώματά σας σε μια ορισμένη χώρα, σαρώστε τον παρακάτω κωδικό QR ή ρωτήστε τον πωλητή."
  address: "europa.eu/youreurope/εγγυήσεις"
  commercial: "Οι πωλητές και οι παραγωγοί μπορούν επίσης να προσφέρουν εμπορικές εγγυήσεις, οι οποίες ισχύουν ανεξάρτητα από τη νόμιμη εγγύηση. Για παράδειγμα, μπορεί να δείτε το σήμα GARAN, που δηλώνει εμπορική εγγύηση όσον αφορά την ανθεκτικότητα η οποία προσφέρεται από τον παραγωγό χωρίς πρόσθετο κόστος και καλύπτει ολόκληρο το αγαθό."
en:
  title: "Legal guarantee"
  description: "The European Union’s harmonised notice and its text."
  image_alt: "The EU harmonised notice on the legal guarantee. Its full text follows."
  new_tab: "opens in a new tab"
  text_heading: "The notice as text"
  claim: "Minimum two-year legal guarantee protection for goods sold in the European Union."
  rights: "Consumers can claim their rights under the legal guarantee of conformity, for example if goods:"
  not_as_described: "do not match the description;"
  not_working: "do not function as intended."
  liable: "Sellers are liable for any lack of conformity which existed when the goods were delivered, and which becomes apparent within the legal guarantee period. Sellers in such a situation are required to offer:"
  remedy_repair: "free repair or free replacement;"
  remedy_reduction: "in some cases, a price reduction or full reimbursement."
  what_to_do: "What to do if you receive non-conforming goods:"
  step_contact: "Contact the seller as soon as possible to report the issue;"
  step_proof: "Provide proof of purchase, such as a receipt, invoice, or bank statement."
  longer: "Some countries have a longer legal guarantee period. For second-hand goods, a shorter period may apply, but not less than one year."
  more_information: "For more information on your rights in a specific country, scan the QR code below or ask the seller."
  address: "europa.eu/youreurope/guarantees"
  commercial: "Sellers and producers may also offer commercial guarantees, which apply independently from the legal guarantee. For example, you may see this GARAN label representing a commercial guarantee of durability offered by the producer at no additional cost and covering the entire good."
</i18n>
