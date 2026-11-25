import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Response } from './Response.nitro'

export * from '#nitro/Networking'

/** Configures a request made with {@linkcode Networking.fetch}. */
export interface RequestOptions {
  /** HTTP method, normalized to uppercase. Defaults to GET. */
  method?: string
  /** Additional request headers. A request with headers rejects cross-origin redirects. */
  headers?: Record<string, string>
  /** UTF-8 request body. GET and HEAD reject bodies. Defaults to text/plain when no Content-Type is supplied. */
  body?: string
}

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNetworking' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridNetworking',
  },
})
export declare class Networking extends HybridObject {
  static fetch(url: string, options?: RequestOptions): Promise<Response>
}
