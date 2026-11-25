import { z } from 'zod/mini'
import feedRequest from '../React Nitro Example/shopFeedRequest.json'

const moneySchema = z.object({
  amount: z.string(),
  currencyCode: z.string(),
})

const productSchema = z.object({
  id: z.string(),
  title: z.string(),
  price: moneySchema,
  originalPrice: z.optional(z.nullable(moneySchema)),
  shop: z.object({ name: z.string() }),
  images: z.array(z.object({ url: z.string() })),
  reviewAnalytics: z.optional(z.nullable(z.object({
    averageRating: z.number(),
    count: z.number(),
  }))),
})

const productCardSchema = z.object({
  __typename: z.literal('ProductCard'),
  product: productSchema,
})

const actionCardSchema = z.object({
  __typename: z.literal('ActionCard'),
  action: z.object({ label: z.string() }),
  subtitle: z.nullable(z.string()),
  backgroundImage: z.nullable(z.object({ url: z.string() })),
  actionDisplayHints: z.optional(z.nullable(z.object({
    options: z.array(z.string()),
  }))),
})

const cardSchema = z.discriminatedUnion('__typename', [productCardSchema, actionCardSchema])

const imageUrlSchema = z.object({ url: z.string() })

const shelfSubtitleSchema = z.discriminatedUnion('__typename', [
  z.object({ __typename: z.literal('Label'), text: z.string() }),
  z.object({
    __typename: z.literal('ShopProductReviewAnalytics'),
    averageRating: z.number(),
    totalProductRatings: z.number(),
  }),
])

const shelfHeaderSchema = z.object({
  title: z.optional(z.nullable(z.string())),
  wordmark: z.optional(z.nullable(imageUrlSchema)),
  subtitle: z.optional(z.nullable(z.unknown())),
  logos: z.optional(z.nullable(z.array(z.object({
    image: z.nullable(z.object({ image: z.nullable(imageUrlSchema) })),
  })))),
})

const shelfUnderlaySchema = z.object({
  incentive: z.optional(z.nullable(z.object({
    totalCashDestinationAmount: z.optional(z.nullable(moneySchema)),
    minimumOrderValue: z.optional(z.nullable(moneySchema)),
  }))),
})

const shelfDisplayHintsSchema = z.object({
  dominantCoverColor: z.optional(z.nullable(z.string())),
  overlayColor: z.optional(z.nullable(z.string())),
  options: z.array(z.string()),
  backgroundMedia: z.nullable(z.object({
    source: z.object({
      url: z.optional(z.string()),
      previewImage: z.optional(z.nullable(imageUrlSchema)),
    }),
  })),
})

const shelfSectionSchema = z.object({
  __typename: z.literal('ShelfSection'),
  metadata: z.optional(z.object({ uuid: z.string() })),
  header: z.optional(z.nullable(shelfHeaderSchema)),
  underlay: z.optional(z.nullable(shelfUnderlaySchema)),
  footer: z.optional(z.nullable(z.object({ title: z.optional(z.nullable(z.string())) }))),
  displayHints: z.optional(z.nullable(shelfDisplayHintsSchema)),
  items: z.object({ nodes: z.array(z.unknown()) }),
})

const mediaItemSchema = z.object({
  title: z.nullable(z.string()),
  subtitle: z.nullable(z.string()),
  image: z.nullable(z.object({ url: z.string() })),
})

const singleSectionSchema = z.object({
  __typename: z.literal('SingleSection'),
  metadata: z.optional(z.object({ uuid: z.string() })),
  item: z.object({ mediaItems: z.array(mediaItemSchema) }),
})

const postMediaSourceSchema = z.discriminatedUnion('__typename', [
  z.object({ __typename: z.literal('Image'), url: z.string() }),
  z.object({ __typename: z.literal('Video'), previewImage: z.nullable(imageUrlSchema) }),
])

const postSectionSchema = z.object({
  __typename: z.literal('SingleSection'),
  header: z.nullable(shelfHeaderSchema),
  underlay: z.nullable(shelfUnderlaySchema),
  item: z.object({
    __typename: z.literal('PostCard'),
    post: z.object({
      id: z.string(),
      shop: z.object({ name: z.string() }),
      caption: z.nullable(z.object({ segments: z.array(z.object({ text: z.string() })) })),
      media: z.nullable(z.object({ source: postMediaSourceSchema })),
      items: z.array(z.unknown()),
    }),
  }),
})

const coverCardSchema = z.object({
  curationCoverCardTitle: z.string(),
  curationCoverCardLogo: z.nullable(z.object({ url: z.string() })),
  curationBackgroundMedia: z.nullable(z.object({
    source: z.object({ url: z.string() }),
  })),
})

const listSectionSchema = z.object({
  __typename: z.literal('ListSection'),
  metadata: z.optional(z.object({ uuid: z.string() })),
  items: z.object({ nodes: z.array(coverCardSchema) }),
})

const containerSectionSchema = z.object({
  __typename: z.literal('ContainerSection'),
  curationSections: z.array(z.unknown()),
})

const bannerSchema = z.object({
  shoppingEvent: z.nullable(z.object({
    handle: z.string(),
    texts: z.object({
      bannerTitle: z.string(),
      expandedBannerSubtitle: z.string(),
    }),
  })),
})

const feedSchema = z.object({
  errors: z.optional(z.array(z.object({ code: z.string(), message: z.string() }))),
  header: z.optional(z.nullable(bannerSchema)),
  sections: z.object({
    nodes: z.array(z.unknown()),
    pageInfo: z.object({ endCursor: z.nullable(z.string()), hasNextPage: z.boolean() }),
  }),
})

const responseSchema = z.object({
  data: z.object({ feed: feedSchema }),
  errors: z.optional(z.array(z.object({ message: z.string() }))),
})

export type FeedProduct = z.output<typeof productSchema>
export type FeedCard = z.output<typeof cardSchema>
export type FeedMediaItem = z.output<typeof mediaItemSchema>
export type FeedCoverCard = z.output<typeof coverCardSchema>

export type FeedSectionData =
  | {
    kind: 'shelf'
    id: string
    title: string | undefined
    subtitle: string | undefined
    logo: string | undefined
    badge: string | undefined
    offerMinimum: string | undefined
    footerTitle: string | undefined
    elevated: boolean
    compact: boolean
    continuesPreviousPage?: true
    fullHeight: boolean
    wordmark: string | undefined
    coverColor: number | undefined
    overlayColor: number | undefined
    backgroundImage: string | undefined
    cards: readonly FeedCard[]
  }
  | {
    kind: 'post'
    id: string
    image: string
    shop: string
    logo: string | undefined
    subtitle: string | undefined
    caption: string | undefined
    products: readonly FeedProduct[]
    offer: string | undefined
  }
  | { kind: 'single'; id: string; media: readonly FeedMediaItem[] }
  | { kind: 'covers'; id: string; cards: readonly FeedCoverCard[] }

export type ShopBanner = {
  lines: readonly string[]
  subtitle: string
}

export class FeedSessionExpired extends Error {}

export type ShopFeed = {
  banner: ShopBanner | undefined
  nextCursor: string | undefined
  sections: readonly FeedSectionData[]
}

export function appendFeedSections(previous: readonly FeedSectionData[], incoming: readonly FeedSectionData[]): FeedSectionData[] {
  const sections = [...previous]
  const seen = new Set<string>()
  for (const section of previous) seen.add(section.id)
  for (const section of incoming) {
    if (seen.has(section.id)) continue
    seen.add(section.id)
    const last = sections[sections.length - 1]
    if (section.kind === 'shelf' && section.compact && last?.kind === 'shelf' && last.compact && last.continuesPreviousPage !== true) {
      sections.push({ ...section, continuesPreviousPage: true })
    } else {
      sections.push(section)
    }
  }
  return sections
}

export function formatPrice(product: FeedProduct): string {
  return formatMoney(product.price)
}

export function formatMoney(money: { amount: string; currencyCode: string }, minimumFractionDigits?: number): string {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency: money.currencyCode, minimumFractionDigits: minimumFractionDigits })
  const numericAmount = Number(money.amount)
  return formatter.format(numericAmount)
}

export function productImageUrl(product: FeedProduct): string | undefined {
  const image = product.images[0]
  return image?.url
}

export function feedProducts(feed: ShopFeed): readonly FeedProduct[] {
  const products: FeedProduct[] = []
  const seen = new Set<string>()
  function addProduct(product: FeedProduct) {
    if (seen.has(product.id)) return
    seen.add(product.id)
    products.push(product)
  }
  for (const section of feed.sections) {
    if (section.kind === 'post') {
      for (const product of section.products) addProduct(product)
    } else if (section.kind === 'shelf') {
      for (const card of section.cards) {
        if (card.__typename === 'ProductCard') addProduct(card.product)
      }
    }
  }
  return products
}

function formatShelfSubtitle(value: unknown): string | undefined {
  const subtitle = shelfSubtitleSchema.safeParse(value)
  if (!subtitle.success) return undefined
  if (subtitle.data.__typename === 'Label') return subtitle.data.text

  const rating = subtitle.data.averageRating.toFixed(1)
  const count = subtitle.data.totalProductRatings.toLocaleString('en-US')
  return `★ ${rating} (${count})`
}

function rgbaColor(hex: string | null | undefined): number | undefined {
  if (hex == null || !/^#[0-9a-f]{8}$/i.test(hex)) return undefined
  const digits = hex.slice(1)
  return Number.parseInt(digits, 16)
}

function parseSection(node: unknown, fallbackId: string): readonly FeedSectionData[] {
  const container = containerSectionSchema.safeParse(node)
  if (container.success) {
    const sections: FeedSectionData[] = []
    for (const [index, nested] of container.data.curationSections.entries()) {
      sections.push(...parseSection(nested, `${fallbackId}-${index}`))
    }
    return sections
  }

  const shelf = shelfSectionSchema.safeParse(node)
  if (shelf.success) {
    const uuid = shelf.data.metadata?.uuid
    const hints = shelf.data.displayHints
    const media = hints?.backgroundMedia?.source
    const background = media?.previewImage?.url ?? media?.url
    const header = shelf.data.header
    const subtitle = formatShelfSubtitle(header?.subtitle)
    const logo = header?.logos?.[0]?.image?.image?.url
    const incentive = shelf.data.underlay?.incentive
    const offer = incentive?.totalCashDestinationAmount
    const minimum = incentive?.minimumOrderValue
    const amount = offer == null ? undefined : formatMoney(offer, 0)
    const offerMinimum = minimum == null ? undefined : formatMoney(minimum, 0)
    const cards: FeedCard[] = []
    const nested: FeedSectionData[] = []
    for (const [index, item] of shelf.data.items.nodes.entries()) {
      const card = cardSchema.safeParse(item)
      if (card.success) {
        cards.push(card.data)
        continue
      }
      nested.push(...parseSection(item, `${uuid ?? fallbackId}-${index}`))
    }
    if (cards.length === 0 && nested.length === 0) return []
    if (nested.length > 0) return nested

    const section: FeedSectionData = {
      kind: 'shelf',
      id: uuid ?? fallbackId,
      title: header?.title ?? undefined,
      subtitle: subtitle,
      logo: logo,
      badge: amount === undefined ? undefined : `Save ${amount}`,
      offerMinimum: offerMinimum,
      footerTitle: shelf.data.footer?.title ?? undefined,
      elevated: hints?.options.includes('ELEVATED') === true,
      compact: hints?.options.includes('SCREEN_SIZE_HALF') === true,
      wordmark: header?.wordmark?.url,
      coverColor: rgbaColor(hints?.dominantCoverColor),
      overlayColor: rgbaColor(hints?.overlayColor),
      fullHeight: hints?.options.includes('SCREEN_SIZE_FULL') === true,
      backgroundImage: background,
      cards: cards,
    }
    return [section]
  }

  const postSection = postSectionSchema.safeParse(node)
  if (postSection.success) {
    const { header, item, underlay } = postSection.data
    const post = item.post
    const source = post.media?.source
    if (source == null) return []
    const image = source.__typename === 'Video' ? source.previewImage?.url : source.url
    if (image === undefined) return []

    const products: FeedProduct[] = []
    const seen = new Set<string>()
    for (const item of post.items) {
      const card = productCardSchema.safeParse(item)
      if (!card.success) continue
      const product = card.data.product
      if (seen.has(product.id)) continue
      seen.add(product.id)
      products.push(product)
    }
    const segments = post.caption?.segments.map(segment => segment.text)
    const incentive = underlay?.incentive
    const saving = incentive?.totalCashDestinationAmount
    const minimum = incentive?.minimumOrderValue
    let offer: string | undefined
    if (saving != null) {
      const amount = formatMoney(saving, 0)
      offer = `Save ${amount}`
      if (minimum != null) {
        const threshold = formatMoney(minimum, 0)
        offer += ` on orders over ${threshold}`
      }
    }
    return [{
      kind: 'post',
      id: post.id,
      image: image,
      shop: post.shop.name,
      logo: header?.logos?.[0]?.image?.image?.url,
      subtitle: formatShelfSubtitle(header?.subtitle),
      caption: segments?.join(''),
      products: products,
      offer: offer,
    }]
  }

  const single = singleSectionSchema.safeParse(node)
  if (single.success) {
    const section: FeedSectionData = {
      kind: 'single',
      id: single.data.metadata?.uuid ?? fallbackId,
      media: single.data.item.mediaItems,
    }
    return [section]
  }

  const covers = listSectionSchema.safeParse(node)
  if (covers.success) {
    const section: FeedSectionData = {
      kind: 'covers',
      id: covers.data.metadata?.uuid ?? fallbackId,
      cards: covers.data.items.nodes,
    }
    return [section]
  }

  return []
}

function parseBanner(feed: z.output<typeof feedSchema>): ShopBanner | undefined {
  const event = feed.header?.shoppingEvent
  if (event === undefined || event === null) return undefined
  const texts = event.texts
  const banner: ShopBanner = {
    lines: texts.bannerTitle.split('\\n'),
    subtitle: texts.expandedBannerSubtitle,
  }
  return banner
}

const requestBodySchema = z.looseObject({
  variables: z.looseObject({ first: z.number(), feedId: z.string() }),
})

function pageRequestBody(after: string): string {
  const raw: unknown = JSON.parse(feedRequest.body)
  const template = requestBodySchema.parse(raw)
  const variables = { ...template.variables, first: 6, after: after }
  return JSON.stringify({ ...template, variables: variables })
}

export async function loadShopFeed(after?: string, sessionId?: string): Promise<ShopFeed> {
  const headers = sessionId === undefined ? feedRequest.headers : { ...feedRequest.headers, 'Session-Id': sessionId }
  const body = after === undefined ? feedRequest.body : pageRequestBody(after)
  const response = await fetch(feedRequest.url, {
    method: feedRequest.method,
    headers: headers,
    body: body,
  })
  if (!response.ok) {
    throw new Error(`Shop feed request failed (HTTP ${response.status}).`)
  }

  const payload: unknown = await response.json()
  const parsed = responseSchema.safeParse(payload)
  if (!parsed.success) {
    throw new Error('Shop returned an invalid feed response.')
  }

  const error = parsed.data.errors?.[0]
  if (error !== undefined) {
    throw new Error(`Shop feed request failed: ${error.message}`)
  }

  const serverFeed = parsed.data.data.feed
  const feedError = serverFeed.errors?.[0]
  if (feedError?.code === 'SESSION_EXPIRED') throw new FeedSessionExpired(feedError.message)
  if (feedError !== undefined) throw new Error(feedError.message)
  const sections: FeedSectionData[] = []
  const connection = serverFeed.sections
  const { endCursor, hasNextPage } = connection.pageInfo
  if (hasNextPage && (!endCursor || endCursor === after)) {
    throw new Error('Shop returned a feed page without an advancing cursor.')
  }
  for (const [index, node] of connection.nodes.entries()) {
    const section = parseSection(node, `${after ?? 'first'}-${index}`)
    sections.push(...section)
  }

  const feed: ShopFeed = {
    banner: parseBanner(serverFeed),
    nextCursor: hasNextPage && endCursor !== null ? endCursor : undefined,
    sections: sections,
  }
  return feed
}
