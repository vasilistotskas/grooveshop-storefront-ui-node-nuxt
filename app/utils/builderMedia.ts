/**
 * What the editor calls an image of the media library: the name of its file.
 * An asset holds a path (`media/<store>/uploads/<folder>/<file>`) and no name
 * of its own, and a path is what media-stream serves, not what a person reads.
 * Django stores an upload as `<readable part>-<32 hex digits>.<extension>`, so
 * no two files ever share a path; the random part is left out here.
 */
export function builderMediaName(path: string): string {
  return decodeURIComponent(path.split('/').at(-1) ?? path).replace(/-[0-9a-f]{32}(?=\.[^.]+$)/, '')
}
