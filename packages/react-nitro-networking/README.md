# React Nitro Networking

## HTTP

`Networking.fetch(url, { headers })` performs a GET using `URLSession`. React Nitro's
global `fetch` exposes the same API. Header values are forwarded as supplied:

```ts
const response = await fetch('https://example.com/api/items', {
  headers: { Authorization: token, Accept: 'application/json' },
})
if (response.ok === false) throw new Error(`Request failed (${response.status})`)
const text = await response.text()
const items: unknown = JSON.parse(text)
```

Response header names are lowercase. `text()` returns UTF-8 text; `json()` currently
returns validated JSON text rather than a parsed JavaScript object. Request methods,
bodies, and cancellation are not exposed yet.

## WebSockets

`Networking.createWebSocket(url)` starts connecting immediately. Each socket supports text and
`ArrayBuffer` messages. Listeners are additive and return a subscription with an idempotent `remove()`.

```ts
import { Networking } from 'react-nitro-networking'

const socket = Networking.createWebSocket('wss://example.com/socket')
const messages = socket.addOnMessageReceivedListener((data) => {
  console.log(data)
})
socket.addOnOpenedListener(() => console.log('Connected'))
socket.addOnErrorListener((error) => console.error(error))
socket.addOnClosedListener(() => console.log('Closed'))

try {
  // send() waits for the handshake if the connection is still opening.
  await socket.send('Hello')
} catch (error) {
  console.error('Could not send:', error)
}

// When the connection is no longer needed:
messages.remove()
socket.close()
```

Binary messages use the same methods. Await sends to preserve their order:

```ts
await socket.send(new Uint8Array([0, 1, 255]).buffer)
await socket.send(new ArrayBuffer(0))
```

Invalid URLs throw from `createWebSocket()`. Handshake and transport failures notify error listeners,
then closed listeners. Late opened listeners are notified if the socket is still open; late error
and closed listeners receive the terminal outcome. `close()` is idempotent, releases listeners,
and reports local shutdown without waiting for a peer acknowledgement. Reconnecting requires a new socket.

Receiving starts immediately. Until the first message listener is registered, up to 64 messages
or 1 MiB are buffered. Exceeding either limit closes the connection with an error. After the first
subscription, messages without listeners are discarded. Closing also discards buffered messages.

The current implementation supports Apple platforms through `URLSessionWebSocketTask`.
