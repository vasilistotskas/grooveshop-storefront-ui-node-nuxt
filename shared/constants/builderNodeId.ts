/**
 * The longest a node id may be (`BUILDER_NODE_ID_PATTERN`); Django's `NODE_ID`
 * holds the same. In a file of its own: every page with an anchor reads it
 * (`freeNodeId`), and the rest of the builder's constants are 1.4 kB of script
 * that page needs none of.
 */
export const BUILDER_NODE_ID_MAX_LENGTH = 64
