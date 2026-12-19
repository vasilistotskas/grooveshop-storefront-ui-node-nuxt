/**
 * The brand icon of a social sign-in provider, by allauth's provider id —
 * the providers the platform installs (Django `INSTALLED_APPS`). One
 * a store adds later, before an icon is mapped here, is drawn with a
 * generic sign-in glyph rather than none.
 */
const SOCIAL_PROVIDER_ICONS: Readonly<Record<string, string>> = {
  google: 'i-brand-google',
  facebook: 'i-mdi-facebook',
  github: 'i-mdi-github',
  discord: 'i-mdi-discord',
}

export function socialProviderIcon(providerId: string): string {
  return SOCIAL_PROVIDER_ICONS[providerId] ?? 'i-lucide-log-in'
}
