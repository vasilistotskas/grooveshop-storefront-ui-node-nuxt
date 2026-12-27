import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import BlogContent from '~/components/Blog/BlogContent.vue'
import WebsideBlogContent from '~/components/variants/webside/Blog/BlogContent.vue'
import { trees } from '~~/test/helpers/trees'

/**
 * An embedded player in a post body is a play button until the visitor
 * presses it (`sanitizeRichHtml`); this plugin turns the press into the
 * player. A blog body is never hydrated, so the press reaches nothing but
 * this one document listener — the reason the spec mounts the real bodies
 * of both trees and clicks the real button.
 */
const SHORT
  = '<p><iframe title="YouTube video player" style="display: table; margin-left: auto;" '
    + 'src="https://www.youtube.com/embed/eIiZ-JHL5aw?start=12" width="315" height="560" '
    + 'frameborder="0" allowfullscreen="allowfullscreen"></iframe></p>'

describe.each(trees(BlogContent, WebsideBlogContent))('embed-facade plugin, $tree Blog/BlogContent', ({ C }) => {
  async function render(html = SHORT) {
    // What Django says of the post's videos: only these may play in the page.
    const embeddedVideos = [{ videoId: 'eIiZ-JHL5aw', madeForKids: false }]
    return mountSuspended(C, { route: false, attachTo: document.body, props: { html, embeddedVideos } })
  }

  it('loads no player until the visitor presses play', async () => {
    const wrapper = await render()

    expect(wrapper.find('iframe').exists()).toBe(false)
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe(useNuxtApp().$i18n.t('a11y.play_video'))
  })

  it('draws the poster from the store\'s own media host, never from YouTube', async () => {
    const wrapper = await render()

    const style = wrapper.get('button').attributes('style')
    expect(style).toContain('youtube/eIiZ-JHL5aw/720/1280/cover/center/transparent/0/80.webp')
    expect(style).not.toContain('ytimg')
  })

  it('swaps the button for the privacy-enhanced player, in the same box, playing at once', async () => {
    const wrapper = await render()

    await wrapper.get('button').trigger('click')

    expect(wrapper.find('button').exists()).toBe(false)
    const player = wrapper.get('iframe')
    expect(player.attributes('src')).toBe('https://www.youtube-nocookie.com/embed/eIiZ-JHL5aw?autoplay=1&start=12')
    expect(player.attributes('title')).toBe('YouTube video player')
    expect(player.attributes('style')).toContain('--embed-w: 315px; --embed-ratio: 315 / 560')
    expect(player.attributes('style')).toContain('display: table; margin-left: auto')
    expect(player.classes()).toEqual(['rich-embed', 'embed-portrait'])
    expect(player.attributes('allow')).toContain('autoplay')
    // The page's own rule says what it is told of the page (`app.head`, nuxt.config.ts).
    expect(player.attributes('referrerpolicy')).toBeUndefined()
    expect(document.activeElement).toBe(player.element)
  })

  it('does the same for an embed with no poster, from Vimeo', async () => {
    const vimeo = await render('<iframe src="https://player.vimeo.com/video/76979871"></iframe>')
    expect(vimeo.find('iframe').exists()).toBe(false)
    await vimeo.get('button').trigger('click')
    expect(vimeo.get('iframe').attributes('src')).toBe('https://player.vimeo.com/video/76979871?autoplay=1')
  })

  it('leaves a link to YouTube to the browser: pressing it loads no player', async () => {
    const wrapper = await render('<iframe src="https://www.youtube.com/embed/videoseries?list=PL123"></iframe>')
    const link = wrapper.get('a.embed-facade')
    link.element.addEventListener('click', event => event.preventDefault())

    await link.trigger('click')

    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(link.attributes('href')).toBe('https://www.youtube.com/playlist?list=PL123')
  })

  it('ignores a button that only looks like a facade', async () => {
    const wrapper = await render()
    const button = wrapper.get('button')
    button.element.dataset.embedSrc = 'https://evil.example/embed/x'

    await button.trigger('click')

    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(true)
  })
})
