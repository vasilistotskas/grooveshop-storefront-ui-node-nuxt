import { describe, expect, it } from 'vitest'

describe('the gate', () => {
  it('is red when a shard has a failing test', () => {
    expect(1).toBe(2)
  })
})
