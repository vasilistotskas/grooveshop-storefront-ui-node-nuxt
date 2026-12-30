<script lang="ts" setup>
const { t } = useStoreI18n('components/Builder/PresenceNotice')
const store = useBuilderEditorStore()
const presence = useBuilderPresenceStore()
const { documentKey } = useBuilderEditorView()
const { documentLabel } = useBuilderLabels()

type PresenceLine
  = { key: string, kind: 'people', text: string }
    | { key: string, kind: 'ownApp', app: string, document: string }
    | { key: string, kind: 'otherApp', app: string, name: string, document: string }

/** What this editor has open: the page, the section groups around it and the theme (`documentsWith`). */
const documents = computed(() => store.documentsWith(documentKey.value))

// A beat now, and another every `BUILDER_PRESENCE_HEARTBEAT_MS`; a beat of its
// own when the documents change, so a page opened is seen at once.
useIntervalFn(() => presence.beat(documents.value), BUILDER_PRESENCE_HEARTBEAT_MS, { immediateCallback: true })
watch(documents, value => presence.beat(value))

// Leaving the editor lets go of the documents at once rather than after a lapse.
useEventListener(window, 'pagehide', () => presence.leave())
onBeforeUnmount(() => {
  void presence.leave()
})

/** The people on each document in one line, and a line for each AI app: one staff member may have several, beside themselves. */
const lines = computed<PresenceLine[]>(() => documents.value.flatMap((key) => {
  const entries = presence.others[key] ?? []
  if (!entries.length) return []
  const document = documentLabel(key)
  const people = entries.filter(entry => entry.agent === null)
  const apps = entries.filter(entry => entry.agent !== null)
  const out: PresenceLine[] = []
  if (people.length) {
    out.push({
      key: `${key}:people`,
      kind: 'people',
      text: t('line', { names: people.map(({ name }) => name).join(', '), document }, people.length),
    })
  }
  for (const app of apps) {
    const lineKey = `${key}:${app.id}:${app.agent}`
    if (store.staffId !== undefined && app.id === store.staffId) {
      out.push({ key: lineKey, kind: 'ownApp', app: app.agent!, document })
    }
    else {
      out.push({ key: lineKey, kind: 'otherApp', app: app.agent!, name: app.name, document })
    }
  }
  return out
}))

const title = computed(() => lines.value.every(line => line.kind === 'ownApp') ? t('titleOwnApp') : t('title'))
</script>

<template>
  <UAlert
    v-if="lines.length"
    role="status"
    icon="i-lucide-users"
    color="info"
    variant="subtle"
    :title="title"
    class="rounded-none"
  >
    <template #description>
      <ul class="list-none">
        <li
          v-for="line in lines"
          :key="line.key"
        >
          <template v-if="line.kind === 'people'">
            {{ line.text }}
          </template>
          <i18n-t
            v-else-if="line.kind === 'ownApp'"
            keypath="ownApp"
          >
            <template #app>
              <span
                class="inline-block max-w-48 truncate align-bottom font-medium"
                :title="line.app"
              >{{ line.app }}</span>
            </template>
            <template #document>
              {{ line.document }}
            </template>
          </i18n-t>
          <i18n-t
            v-else
            keypath="otherApp"
          >
            <template #app>
              <span
                class="inline-block max-w-48 truncate align-bottom font-medium"
                :title="line.app"
              >{{ line.app }}</span>
            </template>
            <template #name>
              {{ line.name }}
            </template>
            <template #document>
              {{ line.document }}
            </template>
          </i18n-t>
        </li>
      </ul>
    </template>
  </UAlert>
</template>

<i18n lang="yaml">
el:
  title: Άλλοι επεξεργάζονται το ίδιο περιεχόμενο
  titleOwnApp: Η εφαρμογή AI σας γράφει στο ίδιο περιεχόμενο
  line: "{names} επεξεργάζεται: {document} | {names} επεξεργάζονται: {document}"
  ownApp: "Η εφαρμογή AI σας {app} γράφει σε: {document}"
  otherApp: "Η εφαρμογή AI {app} γράφει σε: {document} για λογαριασμό: {name}"
en:
  title: Others are editing the same content
  titleOwnApp: Your AI app is writing to the same content
  line: "{names} is editing {document} | {names} are editing {document}"
  ownApp: "Your AI app {app} is writing to {document}"
  otherApp: "The AI app {app} is writing to {document} for {name}"
</i18n>
