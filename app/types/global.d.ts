// App-context augmentations: the Vue instance, the Nuxt app and the
// browser window. Here, not at the project root, because each Nuxt type
// context only sees the augmentations inside it.
import type { HookResult } from '@nuxt/schema'
import type { ComponentPublicInstance, Ref } from 'vue'
import type { UseWebSocketReturn } from '@vueuse/core'

declare module 'vue' {
  interface ComponentCustomProperties {
    $authState: Ref<AllAuthResponse | AllAuthResponseError>
    $websocket (): UseWebSocketReturn<any> | null
  }
}

declare module '#app' {
  interface NuxtApp {
    $authState: Ref<AllAuthResponse | AllAuthResponseError>
    $websocket (): UseWebSocketReturn<any> | null
  }

  interface PageMeta {
    /**
     * What a sign-in started on the page brings the shopper back to
     * (`next`, `returnTarget`). Without it, the page's path alone.
     * `'path-and-query'`: its query is view state worth keeping (the
     * listing's sort, filters and page, a search). `'nowhere'`: its path is
     * a one-time token (an unsubscribe, a confirmation, a preview), which no
     * sign-in page's address may carry.
     */
    signInReturn?: 'path-and-query' | 'nowhere'
    /**
     * `false` on a page a mail or a payment opens (`Storefront/MessagePage`)
     * whose address holds no secret: it takes only sections that load no other
     * site and sell nothing (`layoutAccepts`), so the sections a store put
     * around its header and its footer, which may do either, are not drawn there
     * (`Chrome/SectionGroup`, which knows the others by their address,
     * `isPrivateUrl`).
     */
    groupSections?: false
  }

  interface RuntimeNuxtHooks {
    'auth:change': (payload: { detail: AllAuthResponse | AllAuthResponseError, explicit?: boolean, accountDeleted?: boolean }) => HookResult
    /** A part of the page has no script: `part.$el` is where what the server drew of it begins, if it drew any (`useChunkFailureBoundary`). */
    'page:part-lost': (part: ComponentPublicInstance) => HookResult
  }
}

declare global {
  interface Window {
    google: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string
            callback: (token: { client_id: string, credential: string }) => void
          }) => void
          prompt: () => void
        }
      }
    }
  }
}

export {}
