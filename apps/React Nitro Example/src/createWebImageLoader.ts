import { Platform } from 'react-nitro-core'
import { ImageFactory, ImageLoader } from 'react-nitro-renderer/hybrids'

async function fetchImageData(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to load image: HTTP ${response.status}`)
  }
  return response.arrayBuffer()
}

export function createWebImageLoader(url: string, prefetch = false): ImageLoader {
  if (prefetch && Platform.OS === 'ios') {
    // Start the original iOS image decode before the first view mounts.
    const image = fetchImageData(url).then(data => ImageFactory.loadFromEncodedImageDataAsync(data))
    void image.catch(() => {})
    return new ImageLoader(() => image)
  }

  let firstRequest = prefetch ? fetchImageData(url) : undefined
  void firstRequest?.catch(() => {})
  return new ImageLoader(() => {
    const data = firstRequest
    firstRequest = undefined
    return data ?? fetchImageData(url)
  })
}
