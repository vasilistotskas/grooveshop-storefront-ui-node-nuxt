/**
 * What may move the page waits here for a press to end. A press takes the
 * focus, and with it whatever a field does once it is left, before it is let
 * go of; the browser sends a click only when the button is still under the
 * finger then. What waited runs as it is let go of, before that click, so a
 * form sent by it has it all.
 *
 * A release ends a press, never a timer (a busy page runs the timer first). So
 * do the end of a drag and the browser's own menu, which can keep the release
 * to themselves, and a key.
 */
export function useAfterPress() {
  const pressing = ref(false)
  let waiting: (() => void)[] = []

  function letGo() {
    pressing.value = false
    const tasks = waiting
    waiting = []
    for (const task of tasks) task()
  }

  useEventListener('mousedown', () => {
    pressing.value = true
  }, { capture: true })
  useEventListener(['mouseup', 'dragend', 'contextmenu', 'keydown'], letGo, { capture: true })

  return {
    pressing: readonly(pressing),
    /** Runs `task` now, or when the press that is on is let go of. */
    afterPress(task: () => void) {
      if (pressing.value) waiting.push(task)
      else task()
    },
  }
}
