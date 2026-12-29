/**
 * The settings a band's heading row draws, for them to be typed over on the
 * editor's canvas (`useBuilderMark().text`): each by its pointer in the section
 * that hands the band its words. A section names what is its own; a band that
 * is given none marks nothing.
 */
export interface BandTexts {
  eyebrow?: SettingsPointer
  heading?: SettingsPointer
  subheading?: SettingsPointer
}

/** The heading row of most sections, by the names they give its settings. */
export const BAND_TEXTS: BandTexts = { eyebrow: '/eyebrow', heading: '/heading', subheading: '/subheading' }
