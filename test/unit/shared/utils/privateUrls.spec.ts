import { describe, it, expect } from 'vitest'
import { isPrivateUrl } from '~~/shared/utils/privateUrls'

describe('isPrivateUrl', () => {
  it.each([
    '/account/password/reset/key/abc-123',
    '/account/provider/callback',
    '/alerts/confirm/abc',
    '/cart/recover/abc',
    '/checkout/checking?s=1234567890123456',
    '/en/checkout/checking?t=b1a2c3d4',
    '/checkout/success/00000000-0000-4000-8000-000000000000',
    '/email/unsubscribe/abc',
    '/newsletter/confirm/abc',
    '/en/account/password/reset/key/abc-123',
    '/en/checkout/success/00000000-0000-4000-8000-000000000000',
    '/checkout/success/abc/',
    '/account/login?next=%2Fcart%2Frecover%2Fabc',
    '/account/login?next=/cart/recover/abc',
    '/account/login?redirect=/checkout/success/abc',
    '/newsletter/confirm/abc#x',
    '/newsletter/confirm/abc#/x',
    '/newsletter/confirm/abc/#/x',
    '/en/newsletter/confirm/abc#?next=/products',
    '/checkout/checking?s=1234567890123456#/x',
    '/account/login?next=/cart/recover/abc#/x',
    '/account/login?next=%2Fcart%2Frecover%2Fabc%23%2Fx',
    // As the router matches it, in any letter case.
    '/Newsletter/Confirm/abc',
    '/EN/Newsletter/Confirm/abc',
    '/account/login?next=/Cart/Recover/abc',
    // As the browser resolves it.
    '/x/../newsletter/confirm/abc',
    ' /newsletter/confirm/abc',
    '/account/login?next=/x/../cart/recover/abc',
    '/account/login?next=/x/%2e%2e/cart/recover/abc',
    '/account/login?next=%20/cart/recover/abc',
    '/account/login?next=+/cart/recover/abc',
    '/account/login?next=/\tcart/recover/abc',
    '/account/login?next=\\cart\\recover\\abc',
    '/account/login?next=https://shop.test/cart/recover/abc',
    // More than one of a name.
    '/account/login?next=/products&next=/cart/recover/abc',
    '/account/login?next=/products&redirect=/cart/recover/abc',
    // Encoded, once more than it need be.
    '/newsletter/c%6Fnfirm/abc',
    '/newsletter%2Fconfirm%2Fabc',
    '/account/login?next=%252Fcart%252Frecover%252Fabc',
    '/account/login%3Fnext%3D%252Fcart%252Frecover%252Fabc',
    // Beside a broken encoding, which hides nothing.
    '/newsletter%2Fconfirm%2Fabc?utm_term=100%',
    '/newsletter/c%6Fnfirm/abc?q=%FF',
    '/account/login?q=%zz&next=%252Fcart%252Frecover%252Fabc',
    '/account/login?next=%252Fcart%252Frecover%252Fabc%25FF%25',
    // An address in the address of an address.
    '/account/login?next=/account/signup%3Fnext=/cart/recover/abc',
    // What nobody can follow is not known to be free of a secret.
    '//',
    `/account/login?next=%${'25'.repeat(8)}2Fproducts`,
  ])('holds %s private', (path) => {
    expect(isPrivateUrl(path)).toBe(true)
  })

  it.each([
    '/',
    '/en',
    '/products',
    '/products/2/a-product',
    '/cart',
    '/checkout',
    '/checkout/success',
    '/en/checkout/success',
    '/account/password/reset',
    '/account/orders/12',
    '/account/settings/privacy',
    // The data export is downloaded signed in; no address holds its key.
    '/account/settings/privacy?export=a-token',
    '/account/login?next=/products',
    '/products?page=2&ordering=price',
    '/gift-cards?purchase=abc',
    '/products#/newsletter/confirm/abc',
    '/products#?next=/cart/recover/abc',
    '/products?query=100%',
    '/products?query=100%25&page=2',
    '/products?query=%FF%zz%',
    // What somebody searched for, however it reads.
    '/search?query=%26next%3D%2Fcart%2Frecover%2Fabc',
    '/search?query=%2526next%253D%252Fcart%252Frecover%252Fabc',
    '/search?query=%2Fcart%2Frecover%2Fabc&page=2',
    '/account/login?next=%2Fsearch%3Fquery%3D%2526next%253D%252Fcart%252Frecover%252Fabc',
    '/account/login?next=%252Fsearch%253Fquery%253D%252526next%25253D%25252Fcart%25252Frecover%25252Fabc',
    '/en/search?query=%CE%BA%CE%B1%CF%86%CE%AD%CF%82',
    '/account/login?next=%2Fsearch%3Fquery%3D%25CE%25BA%25CE%25B1',
    '/products/2/%CE%BA%CE%B1%CF%86%CE%AD',
    '/cart/recover/abc/../../../products',
    '/newsletter/confirm/abc/more',
  ])('leaves %s alone', (path) => {
    expect(isPrivateUrl(path)).toBe(false)
  })
})
