import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'favourites')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(
      event,
      zGetUserAccountFavouriteProductsPath,
    )
    const query = await getValidatedQuery(event, zGetUserAccountFavouriteProductsQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/user/account/${params.id}/favourite_products`, {
      method: 'GET',
      query,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zGetUserAccountFavouriteProductsResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
