import type { InjectionKey } from 'vue'

/**
 * What Django knows of the videos of the builder page a section is drawn on
 * (the page's `embeddedVideos`), handed from `PageSectionRenderer` to what
 * draws rich text inside it: a section component gets its block's props and
 * nothing about the page.
 */
const SECTION_VIDEOS: InjectionKey<() => readonly EmbeddedVideo[]> = Symbol('section-videos')

export function provideSectionVideos(videos: () => readonly EmbeddedVideo[]) {
  provide(SECTION_VIDEOS, videos)
}

/** The videos of the enclosing section; none outside one, so each is one whose status is not known. */
export function useSectionVideos(): () => readonly EmbeddedVideo[] {
  return inject(SECTION_VIDEOS, () => [])
}
