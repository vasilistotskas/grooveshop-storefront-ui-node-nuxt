import { createError, defineEventHandler } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  const session = await readUserSession(event)
  const oauthParams = session.secure?.oauthParams

  if (!oauthParams) {
    throw createError({ status: 404, statusText: 'No OAuth params found' })
  }

  // Read once: they go with this answer, or not at all.
  const taken = await writeUserSession(event, ({ secure, ...rest }) => {
    const { oauthParams: _read, ...kept } = secure ?? {}
    return { ...rest, secure: kept }
  }, { starts: true })
  if (!taken) throw createError({ status: 404, statusText: 'No OAuth params found' })

  return oauthParams
})
