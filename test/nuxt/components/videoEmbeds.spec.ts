import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Article from '~/components/Blog/Article.vue'
import BlogContent from '~/components/Blog/BlogContent.vue'
import DescriptionPanel from '~/components/Product/DescriptionPanel.vue'
import WebsideBlogContent from '~/components/variants/webside/Blog/BlogContent.vue'
import WebsideDescriptionPanel from '~/components/variants/webside/Product/DescriptionPanel.vue'
import FyteiaProse from '~/components/variants/ekfyseosfyteias/Blog/Prose.vue'

/**
 * YouTube's developer policies, in every component that draws a store's rich
 * text in each design: only a video Django says is not Made For Kids has a
 * player, and it says where it plays from; any other opens on YouTube and
 * nothing is embedded. The bodies are static `v-html`, so the press is the
 * document listener of `embed-facade.client.ts`.
 */
const ID = 'eIiZ-JHL5aw'
const HTML = `<p><iframe title="Βίντεο" src="https://www.youtube.com/embed/${ID}" width="560" height="315"></iframe></p>`

const RENDERERS = [
  ['Blog/Article (default blog post)', Article],
  ['Blog/BlogContent (default content page)', BlogContent],
  ['webside Blog/BlogContent', WebsideBlogContent],
  ['ekfyseosfyteias Blog/Prose', FyteiaProse],
  ['Product/DescriptionPanel', DescriptionPanel],
  ['webside Product/DescriptionPanel', WebsideDescriptionPanel],
] as const

describe.each(RENDERERS)('%s', (_name, C) => {
  const render = (embeddedVideos: readonly EmbeddedVideo[]) =>
    mountSuspended(C as typeof Article, { route: false, attachTo: document.body, props: { html: HTML, embeddedVideos } })

  it('plays a video that is not Made For Kids in the page, under the two links', async () => {
    const wrapper = await render([{ videoId: ID, madeForKids: false }])

    const button = wrapper.get('button.embed-facade')
    const line = wrapper.get('.embed-terms')
    expect(button.attributes('aria-describedby')).toBe(line.attributes('id'))
    expect(line.text()).toContain('Το βίντεο παίζει από το YouTube.')
    expect(line.findAll('a').map(link => link.attributes('href')))
      .toEqual(['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy'])
    await button.trigger('click')
    expect(wrapper.get('iframe').attributes('src')).toContain('https://www.youtube-nocookie.com/embed/')
  })

  it.each([
    ['Made For Kids', [{ videoId: ID, madeForKids: true }]],
    ['not known', [{ videoId: ID, madeForKids: null }]],
    ['missing from the answer', []],
  ])('opens a video that is %s on YouTube and never embeds a player', async (_, embeddedVideos) => {
    const wrapper = await render(embeddedVideos)

    const link = wrapper.get('a.embed-facade')
    expect(link.attributes('href')).toBe(`https://www.youtube.com/watch?v=${ID}`)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('aria-label')).toBe(useNuxtApp().$i18n.t('a11y.watch_on_youtube'))
    // Said to the eye under the poster, and only there: the link's name says it to a screen reader.
    const line = wrapper.get('.embed-external')
    expect(line.text()).toBe(useNuxtApp().$i18n.t('video_embed.opens_on_youtube'))
    expect(line.attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('button, iframe, [data-embed-src], .embed-terms, .embed-note').exists()).toBe(false)
    link.element.addEventListener('click', event => event.preventDefault())
    await link.trigger('click')
    expect(wrapper.find('iframe').exists()).toBe(false)
    // Only the link names YouTube: nothing the page loads does.
    expect(wrapper.html().match(/https:\/\/[^"'\s)]*(?:youtube|ytimg|google)[^"'\s)]*/g)).toEqual([`https://www.youtube.com/watch?v=${ID}`])
  })
})
