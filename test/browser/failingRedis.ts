import { createServer } from 'node:net'
import type { AddressInfo, Socket } from 'node:net'

/** What the fake answers a command that reads or writes. */
export const REDIS_REFUSAL = 'ERR the fake cache refuses every read and write'

/**
 * A Redis that lets the storefront connect and mount it, and refuses every read and write: how a failing cache looks
 * to Nitro, without a Redis to break. Every command a client sends is an array of bulk strings (RESP).
 */
export async function startFailingRedis(): Promise<{ port: number, reads: () => number, stop: () => Promise<void> }> {
  let reads = 0
  const sockets = new Set<Socket>()

  const answer = (command: string) => {
    if (command === 'PING') return '+PONG\r\n'
    // ioredis asks whether the server is still loading before it sends anything.
    if (command === 'INFO') return '$9\r\nloading:0\r\n'
    if (command === 'GET') reads++
    if (['GET', 'SET', 'DEL', 'EXISTS', 'SCAN'].includes(command)) return `-${REDIS_REFUSAL}\r\n`
    return '+OK\r\n'
  }

  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    let received = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      received = Buffer.concat([received, chunk])
      let command = takeCommand(received)
      while (command) {
        socket.write(answer(command.name))
        received = received.subarray(command.length)
        command = takeCommand(received)
      }
    })
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))

  return {
    port: (server.address() as AddressInfo).port,
    reads: () => reads,
    stop: () => new Promise((resolve) => {
      for (const socket of sockets) socket.destroy()
      server.close(() => resolve())
    }),
  }
}

/** The first whole command of `bytes` and how many bytes it takes, once all of it has come. */
function takeCommand(bytes: Buffer): { name: string, length: number } | undefined {
  let at = 0
  const line = () => {
    const end = bytes.indexOf('\r\n', at)
    if (end < 0) return undefined
    const text = bytes.toString('utf8', at, end)
    at = end + 2
    return text
  }
  const parts = Number(line()?.slice(1))
  if (!parts) return undefined
  let name = ''
  for (let part = 0; part < parts; part++) {
    const size = line()
    if (size === undefined) return undefined
    const end = at + Number(size.slice(1))
    if (end + 2 > bytes.length) return undefined
    if (part === 0) name = bytes.toString('utf8', at, end).toUpperCase()
    at = end + 2
  }
  return { name, length: at }
}
