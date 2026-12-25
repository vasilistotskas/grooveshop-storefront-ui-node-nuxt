/** One card of a features grid (`feature_item`) as its section receives it (`sectionProps`), its picture resolved and its link an address. */
export interface FeatureItemProps {
  /** The node's id, given by `sectionProps` for canvas marking. */
  nodeId?: string
  title: string
  text?: string
  icon?: string
  image?: ResolvedImage
  /** The picture is decoration: an explicit choice, so an empty description alone never means it. */
  imageDecorative?: boolean
  to?: string
  /** What the merchant put in the card, in their order. */
  elements?: ElementItem[]
}
