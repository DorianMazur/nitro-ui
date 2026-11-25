import { createContext, type ReactNode, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  createListDataSource,
  Image,
  List,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  type ListRenderers,
  type ListItem,
  type ViewProps,
  useSafeAreaInsets,
  useRootContext,
} from 'react-nitro-renderer'
import { LiquidGlassView } from 'react-nitro-glass'
import { Platform } from 'react-nitro-core'
import { createBottomTabNavigator, NavigationContainer, type TabNavigationProp, type TabNavigationOptions } from 'react-nitro-navigation'
import searchIcon from './assets/icons/search.svg'
import bellIcon from './assets/icons/bell.svg'
import profileIcon from './assets/icons/profile.svg'
import homeIcon from './assets/icons/home.svg'
import ordersIcon from './assets/icons/orders.svg'
import collectionsIcon from './assets/icons/collections.svg'
import bagIcon from './assets/icons/bag.svg'
import { createWebImageLoader } from './createWebImageLoader'
import {
  FeedSessionExpired,
  appendFeedSections,
  feedProducts,
  formatMoney,
  formatPrice,
  loadShopFeed,
  productImageUrl,
  type FeedCard,
  type FeedCoverCard,
  type FeedProduct,
  type FeedSectionData,
  type ShopBanner,
  type ShopFeed,
} from './shopDemoData'

type ShopTabs = { Home: undefined; Orders: undefined; Collections: undefined; Bag: undefined }
type HomePage = 'Home' | 'Search' | 'Saved'
const Tabs = createBottomTabNavigator<ShopTabs>()

function createFeedSessionId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, digit => {
    const random = Math.floor(Math.random() * 16)
    const value = digit === 'x' ? random : (random & 3) | 8
    return value.toString(16)
  })
}

// The iOS app starts its feed session before the native startup prefetch.
const androidFeedSession = Platform.OS === 'android' ? createFeedSessionId() : undefined
const tabOptions = {
  Home: { tabBarIcon: Platform.select({ ios: { sfSymbol: 'house.fill' }, android: homeIcon }) },
  Orders: { tabBarIcon: Platform.select({ ios: { sfSymbol: 'shippingbox.fill' }, android: ordersIcon }) },
  Collections: { tabBarIcon: Platform.select({ ios: { sfSymbol: 'square.grid.2x2.fill' }, android: collectionsIcon }) },
  Bag: { tabBarIcon: Platform.select({ ios: { sfSymbol: 'bag.fill' }, android: bagIcon }) },
} satisfies Record<keyof ShopTabs, TabNavigationOptions>
type PageStatus = 'idle' | 'loading' | 'failed' | 'expired'
type FeedState =
  | { status: 'loading' }
  | { status: 'ready'; feed: ShopFeed; firstPhoto: FirstPhoto | undefined; nextPage: PageStatus }
  | { status: 'failed' }

type FirstPhoto = {
  url: string
  loader: ReturnType<typeof createWebImageLoader>
}

const ShelfActionsContext = createContext<{
  saved: readonly FeedProduct[]
  toggleSaved: (product: FeedProduct) => void
  openShop: (name: string) => void
} | undefined>(undefined)

const FirstPhotoContext = createContext<FirstPhoto | undefined>(undefined)
const productSize = 148
const elevatedProductSize = 118
const elevatedShelfColumns = 2

const purple = 0x5232e7ff
const ink = 0x17151cff
const muted = 0x666370ff
const surface = 0xf4f3f6ff
const white = 0xffffffff
const android = Platform.OS === 'android'
const homeBackground = android ? 0xfcfcfcff : 0xf7f7f7ff
const homeHeaderHeight = android ? 113 : 103
const controlSurface = android ? { background: white, borderColor: 0xe7e7e7ff } : {}
const controlBorder = android ? 1 : 0
const placeholder = 0xebededff

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const
const sampleOrders = [
  { store: 'Road Runner Sports', status: 'Arrives today', initials: 'RR' },
  { store: 'Apple', status: 'In transit', initials: 'A' },
]

function useTapGesture(onPress: () => void) {
  return useCallback(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = onPress
    return [tap]
  }, [onPress])
}

function Pressable({ onPress, ...props }: ViewProps & { onPress: () => void }) {
  const gestures = useTapGesture(onPress)
  return <View {...props} gestureRecognizers={gestures} />
}

function Pill({ label, onPress, selected = false }: {
  label: string
  onPress: () => void
  selected?: boolean
}) {
  const background = selected ? 0xeae4ffff : surface
  const color = selected ? purple : ink
  return (
    <Pressable
      onPress={onPress}
      layout={{ paddingHorizontal: 12, height: 35, justifyContent: 'center' }}
      style={{ background: background, cornerRadius: 18 }}
    >
      <Text fontSize={12} fontWeight="semibold" color={color}>{label}</Text>
    </Pressable>
  )
}

function HomeHeader({ onSearch, onSaved }: {
  onSearch: () => void
  onSaved: () => void
}) {
  const searchGesture = useTapGesture(onSearch)
  return (
    <View layout={{ height: homeHeaderHeight, justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: android ? 0 : 5, paddingBottom: android ? 16 : 10 }}>
      <View layout={{ flexDirection: 'row', alignItems: 'center' }}>
        <LiquidGlassView
          layout={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 8 }}
          style={{ cornerRadius: 20 }}
        >
          <View layout={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }} style={{ background: 0xb5a4f6ff, cornerRadius: 16 }}>
            {android
              ? <Image image={profileIcon} layout={{ width: 21, height: 21 }} />
              : <Text fontSize={16} color={white}>◉</Text>}
          </View>
        </LiquidGlassView>
        <LiquidGlassView
          interactive
          gestureRecognizers={searchGesture}
          layout={{ flex: 1, height: 43, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderWidth: controlBorder }}
          style={{ ...controlSurface, cornerRadius: 22 }}
        >
          {android
            ? <Image image={searchIcon} layout={{ width: 20, height: 20 }} />
            : <Text fontSize={19} color={muted}>⌕</Text>}
          <Text fontSize={14} color={muted} layout={{ marginLeft: 8 }}>Search</Text>
        </LiquidGlassView>
        <LiquidGlassView
          layout={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: 8, borderWidth: controlBorder }}
          style={{ ...controlSurface, cornerRadius: 20 }}
        >
          {android
            ? <Image image={bellIcon} layout={{ width: 20, height: 20 }} />
            : <Text fontSize={13} color={ink}>●</Text>}
        </LiquidGlassView>
      </View>
      <View layout={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <LiquidGlassView
          layout={{ height: android ? 40 : 35, paddingHorizontal: 13, justifyContent: 'center', borderWidth: controlBorder }}
          style={{ ...controlSurface, cornerRadius: android ? 20 : 18 }}
        >
          <Text fontSize={13} fontWeight="semibold" color={ink}>For You</Text>
        </LiquidGlassView>
        <View layout={{ paddingHorizontal: 4, paddingVertical: 1 }} style={{ background: 0x9f173fff, cornerRadius: 3 }}>
          <Text fontSize={12} fontWeight="bold" color={white}>Holiday Sale</Text>
        </View>
        <Text fontSize={13} fontWeight="semibold" color={muted}>Gifts</Text>
        <Text fontSize={13} fontWeight="semibold" color={muted}>Following</Text>
        <Pressable onPress={onSaved} layout={{ height: 35, justifyContent: 'center', paddingHorizontal: 3 }}>
          <Text fontSize={13} fontWeight="semibold" color={ink}>Saved</Text>
        </Pressable>
      </View>
    </View>
  )
}

function HomeFeedPlaceholder() {
  return (
    <View layout={{ flex: 1, paddingTop: 4, paddingHorizontal: 16 }}>
      <View layout={{ flexDirection: 'row', marginBottom: 14 }}>
        <View layout={{ flex: 1, height: 66, marginRight: 8 }} style={{ background: placeholder, cornerRadius: 14 }} />
        <View layout={{ flex: 1, height: 66 }} style={{ background: placeholder, cornerRadius: 14 }} />
      </View>
      <View layout={{ height: 305 }} style={{ background: placeholder, cornerRadius: 22 }} />
    </View>
  )
}

function shopifyThumbnail(url: string | undefined, size: number): string | undefined {
  if (url === undefined || !url.startsWith('https://cdn.shopify.com/')) return url
  // Size for the demo's 3× display target, in physical pixels.
  const pixels = size * 3
  const queryIndex = url.indexOf('?')
  const path = queryIndex === -1 ? url : url.slice(0, queryIndex)
  const query = queryIndex === -1 ? [] : url.slice(queryIndex + 1).split('&')
  const parameters = query.filter(parameter => {
    const key = parameter.split('=', 1)[0]
    return key !== 'width' && key !== 'height' && key !== 'crop'
  })
  parameters.push(`width=${pixels}`, `height=${pixels}`, 'crop=center')
  const search = parameters.join('&')
  return `${path}?${search}`
}

function shelfCardPhoto(card: FeedCard, elevated: boolean): string | undefined {
  if (card.__typename === 'ActionCard') {
    if (card.actionDisplayHints?.options.includes('PILL') === true) return undefined
    return card.backgroundImage?.url
  }

  const size = elevated ? elevatedProductSize : productSize
  const url = productImageUrl(card.product)
  return shopifyThumbnail(url, size)
}

function compactTileSize(section: ShelfSection): number {
  return section.backgroundImage !== undefined || section.badge !== undefined ? 120 : 140
}

function firstSectionPhoto(section: FeedSectionData): string | undefined {
  switch (section.kind) {
    case 'shelf': {
      if (section.elevated && section.backgroundImage !== undefined) return section.backgroundImage
      const cards = section.cards.slice(0, elevatedShelfColumns)
      for (const card of cards) {
        let url: string | undefined
        if (section.compact && card.__typename === 'ProductCard') {
          const image = productImageUrl(card.product)
          const size = compactTileSize(section)
          url = shopifyThumbnail(image, size)
        } else {
          url = shelfCardPhoto(card, section.elevated)
        }
        if (url !== undefined) return url
      }
      return undefined
    }
    case 'post':
      return section.image
    case 'single':
      return section.media[0]?.image?.url
    case 'covers': {
      for (const card of section.cards.slice(0, 2)) {
        const url = card.curationBackgroundMedia?.source.url
        if (url !== undefined) return url
      }
      return undefined
    }
  }
}

function startFirstPhoto(feed: ShopFeed): FirstPhoto | undefined {
  for (const section of feed.sections) {
    const url = firstSectionPhoto(section)
    if (url === undefined) continue

    const loader = createWebImageLoader(url, true)
    return { url: url, loader: loader }
  }

  return undefined
}

function Photo({ url, layout, resizeMode = 'cover' }: { url?: string; layout: ViewProps['layout']; resizeMode?: 'cover' | 'contain' }) {
  const firstPhoto = useContext(FirstPhotoContext)
  const loader = useMemo(() => {
    if (url === undefined) return undefined
    if (firstPhoto?.url === url) {
      return firstPhoto.loader
    }
    return createWebImageLoader(url)
  }, [firstPhoto, url])

  return <Image image={loader} recyclingKey={url} resizeMode={resizeMode} layout={layout} />
}

function OrderStrip({ onPress }: { onPress: () => void }) {
  return (
    <View layout={{ flexDirection: 'row', marginBottom: 10 }}>
      {sampleOrders.map((order, index) => (
        <Pressable
          key={order.store}
          onPress={onPress}
          layout={{
            flex: 1,
            height: 49,
            paddingHorizontal: 8,
            flexDirection: 'row',
            alignItems: 'center',
            marginLeft: index === 0 ? 0 : 6,
            borderWidth: 1,
          }}
          style={{ background: white, cornerRadius: 17, borderColor: 0xebe9efff }}
        >
          <View
            layout={{ height: 26, width: 26, alignItems: 'center', justifyContent: 'center' }}
            style={{ background: surface, cornerRadius: 13 }}
          >
            <Text fontSize={9} fontWeight="semibold" color={muted}>{order.initials}</Text>
          </View>
          <View layout={{ flex: 1, marginLeft: 7, marginRight: 7 }}>
            <Text color={muted} fontSize={9} numberOfLines={1}>{order.store}</Text>
            <Text color={ink} fontSize={11} fontWeight="semibold" numberOfLines={1}>{order.status}</Text>
          </View>
          <Text fontSize={13}>📦</Text>
        </Pressable>
      ))}
    </View>
  )
}

function EventBanner({ banner }: { banner: ShopBanner }) {
  return (
    <View
      layout={{ padding: 16, paddingTop: 18, paddingBottom: 18, marginBottom: 12 }}
      style={{ background: purple, cornerRadius: 22 }}
    >
      {banner.lines.map(line => (
        <Text key={line} color={white} fontSize={24} fontWeight="bold">{line}</Text>
      ))}
      <Text color={white} fontSize={12} layout={{ marginTop: 6 }}>{banner.subtitle}</Text>
    </View>
  )
}

function FeedCardCell({ card, openProduct }: {
  card: FeedCard
  openProduct: (product: FeedProduct) => void
}) {
  const photo = shelfCardPhoto(card, false)
  if (card.__typename === 'ActionCard') {
    const pill = card.actionDisplayHints?.options.includes('PILL') === true
    if (pill) {
      return (
        <View layout={{ justifyContent: 'center', paddingRight: 8 }}>
          <View layout={{ height: 35, paddingHorizontal: 14, justifyContent: 'center' }} style={{ background: surface, cornerRadius: 18 }}>
            <Text fontSize={12} fontWeight="semibold" color={ink}>{card.action.label}</Text>
          </View>
        </View>
      )
    }
    const subtitle = card.subtitle
    return (
      <View
        layout={{ width: 344, height: 170, overflow: 'hidden', justifyContent: 'flex-end', padding: 14 }}
        style={{ background: ink, cornerRadius: 18 }}
      >
        <Photo url={photo} layout={fill} />
        <View
          layout={fill}
          style={{ background: { type: 'linear-gradient', colors: [0x17151c00, 0x17151ccc], start: { x: 0, y: 0.4 }, end: { x: 0, y: 1 } } }}
        />
        <Text color={white} fontSize={19} fontWeight="semibold">{card.action.label}</Text>
        {subtitle !== null && <Text color={white} fontSize={12} layout={{ marginTop: 3 }}>{subtitle}</Text>}
      </View>
    )
  }

  const product = card.product
  return (
    <Pressable
      onPress={() => openProduct(product)}
      layout={{ width: productSize, height: 224 }}
    >
      <View layout={{ width: productSize, height: productSize, overflow: 'hidden' }} style={{ background: surface, cornerRadius: 16 }}>
        <Photo url={photo} layout={fill} />
      </View>
      <Text fontSize={13} fontWeight="semibold" numberOfLines={2} layout={{ marginTop: 8 }}>{product.title}</Text>
      <Text fontSize={13} fontWeight="semibold" layout={{ marginTop: 4 }}>{formatPrice(product)}</Text>
      <Text fontSize={11} color={muted} numberOfLines={1} layout={{ marginTop: 3 }}>{product.shop.name}</Text>
    </Pressable>
  )
}

type ShelfCellTypes = { card: FeedCard }
type ShelfSection = FeedSectionData & { kind: 'shelf' }

function cardKey(card: FeedCard): string {
  if (card.__typename === 'ProductCard') return card.product.id
  return card.action.label
}

function cardItemWidth(card: FeedCard): number {
  if (card.__typename === 'ActionCard') return card.actionDisplayHints?.options.includes('PILL') === true ? 128 : 352
  return 156
}

function ElevatedShelf({ section, openProduct }: {
  section: ShelfSection
  openProduct: (product: FeedProduct) => void
}) {
  const cards = section.cards
  const rows: FeedCard[][] = []
  for (let index = 0; index < cards.length; index += elevatedShelfColumns) {
    const row = cards.slice(index, index + elevatedShelfColumns)
    rows.push(row)
  }

  const hasBackground = section.backgroundImage !== undefined
  const topPadding = section.fullHeight ? 28 : 20
  const photoHeight = section.fullHeight ? 144 : 132
  const gridInset = section.fullHeight ? 24 : 44

  return (
    <View layout={{ overflow: 'hidden', marginBottom: 14 }} style={{ background: 0xe9e4dfff, cornerRadius: 24 }}>
      <Photo url={section.backgroundImage} layout={fill} />
      {hasBackground && (
        <View
          layout={fill}
          style={{ background: { type: 'linear-gradient', colors: [0x17151c0a, 0x17151c00, 0x17151c30], start: { x: 0, y: 0 }, end: { x: 0, y: 1 } } }}
        />
      )}
      <View layout={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: topPadding, marginBottom: 16 }}>
        {section.logo !== undefined && (
          <View layout={{ width: 26, height: 26, marginRight: 8, overflow: 'hidden' }} style={{ background: white, cornerRadius: 13 }}>
            <Photo url={section.logo} layout={fill} />
          </View>
        )}
        {section.title !== undefined && (
          <Text fontSize={section.fullHeight ? 22 : 15} fontWeight="bold" numberOfLines={2} color={ink} layout={{ flex: 1 }}>
            {section.title}
          </Text>
        )}
        {section.subtitle !== undefined && (
          <Text fontSize={11} fontWeight="semibold" numberOfLines={1} color={ink} layout={{ marginLeft: 8 }}>
            {section.subtitle}
          </Text>
        )}
      </View>
      <View layout={{ paddingHorizontal: gridInset, paddingBottom: 14 }}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} layout={{ flexDirection: 'row', marginBottom: rowIndex === rows.length - 1 ? 0 : 8 }}>
            {row.map((card, columnIndex) => {
              const photo = shelfCardPhoto(card, true)
              const marginRight = columnIndex === 0 ? 8 : 0
              if (card.__typename === 'ActionCard') {
                return (
                  <View
                    key={columnIndex}
                    layout={{ flex: 1, height: photoHeight, marginRight: marginRight, overflow: 'hidden', justifyContent: 'flex-end', padding: 8 }}
                    style={{ background: surface, cornerRadius: 16 }}
                  >
                    <Photo url={photo} layout={fill} />
                    <Text fontSize={12} fontWeight="semibold" color={ink}>{card.action.label}</Text>
                  </View>
                )
              }
              const product = card.product
              return (
                <Pressable
                  key={columnIndex}
                  onPress={() => openProduct(product)}
                  layout={{ flex: 1, height: photoHeight, marginRight: marginRight, overflow: 'hidden' }}
                  style={{ background: 0xf1f1f1ff, cornerRadius: 16 }}
                >
                  <Photo url={photo} layout={fill} />
                  <Text
                    fontSize={10}
                    fontWeight="semibold"
                    color={white}
                    layout={{ position: 'absolute', left: 7, top: 7, paddingHorizontal: 7, paddingVertical: 3 }}
                    style={{ background: 0x34343870, cornerRadius: 10 }}
                  >
                    {formatPrice(product)}
                  </Text>
                </Pressable>
              )
            })}
            {row.length === 1 && <View layout={{ flex: 1 }} />}
          </View>
        ))}
      </View>
      {section.footerTitle !== undefined && (
        <Text fontSize={22} fontWeight="bold" color={ink} layout={{ marginLeft: 16, marginRight: 16, marginBottom: 14 }}>
          {section.footerTitle}
        </Text>
      )}
      {section.badge !== undefined && (
        <View
          layout={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10 }}
          style={{ background: 0x17151cd9 }}
        >
          <View layout={{ paddingHorizontal: 8, paddingVertical: 4 }} style={{ background: 0xc94629ff, cornerRadius: 12 }}>
            <Text fontSize={12} fontWeight="bold" color={white}>{section.badge}</Text>
          </View>
          {section.offerMinimum !== undefined && (
            <Text fontSize={12} color={white} layout={{ marginLeft: 5 }}>
              {`on orders over ${section.offerMinimum}`}
            </Text>
          )}
        </View>
      )}
    </View>
  )
}

function CompactProductTile({ card, size, openProduct }: {
  card: FeedCard
  size: number
  openProduct: (product: FeedProduct) => void
}) {
  const actions = useContext(ShelfActionsContext)
  if (actions === undefined) throw new Error('Shop shelf actions are missing.')
  const layout = { width: size, height: size, overflow: 'hidden' } as const
  const style = { background: surface, cornerRadius: 19 }
  if (card.__typename === 'ActionCard') {
    return <FeedCardCell card={card} openProduct={openProduct} />
  }
  const product = card.product
  const image = productImageUrl(product)
  const photo = shopifyThumbnail(image, size)
  const isSaved = actions.saved.some(item => item.id === product.id)
  return (
    <View layout={layout} style={style}>
      <Pressable onPress={() => openProduct(product)} layout={fill}>
        <Photo url={photo} layout={fill} />
        <View layout={{ position: 'absolute', top: 11, left: 11, paddingHorizontal: 6, paddingVertical: 2 }} style={{ background: 0x15151548, cornerRadius: 9 }}>
          <Text fontSize={10} fontWeight="semibold" color={white}>{formatPrice(product)}</Text>
        </View>
      </Pressable>
      <Pressable onPress={() => actions.toggleSaved(product)} layout={{ position: 'absolute', bottom: 0, right: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <View layout={{ width: 31, height: 31, alignItems: 'center', justifyContent: 'center' }} style={{ cornerRadius: 16, background: 0x15151546 }}>
          <Text color={white} fontSize={20} fontWeight="semibold">{isSaved ? '♥' : '♡'}</Text>
        </View>
      </Pressable>
    </View>
  )
}

function CompactShelf({ section, children }: { section: ShelfSection; children: ReactNode }) {
  const actions = useContext(ShelfActionsContext)
  if (actions === undefined) throw new Error('Shop shelf actions are missing.')
  const hasImage = section.backgroundImage !== undefined
  const color = section.coverColor ?? white
  const red = color >>> 24
  const green = (color >>> 16) & 255
  const blue = (color >>> 8) & 255
  const lightCover = 0.299 * red + 0.587 * green + 0.114 * blue >= 144
  const foreground = lightCover ? ink : white
  const transparent = color - (color % 256)
  const firstProduct = section.cards.find(card => card.__typename === 'ProductCard')
  const shop = firstProduct?.product.shop.name
  return (
    <View layout={{ marginBottom: 16, overflow: 'hidden', borderWidth: 1 }} style={{ cornerRadius: 30, background: color, borderColor: 0x0000000c }}>
      {section.badge !== undefined && <View layout={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 70 }} style={{ background: 0x000000a6 }} />}
      <View layout={{ overflow: 'hidden' }} style={{ background: color, cornerRadius: 28 }}>
        {hasImage && <>
          <Photo url={section.backgroundImage} layout={fill} />
          <View layout={fill} style={{ background: { type: 'linear-gradient', colors: [transparent + 38, color, color], locations: [0, 0.57, 1] } }} />
          {section.overlayColor !== undefined && <View layout={fill} style={{ background: section.overlayColor }} />}
        </>}
        <View layout={{ height: hasImage ? 65 : 80, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
          {section.wordmark !== undefined
            ? <Photo url={section.wordmark} resizeMode="contain" layout={{ width: 74, height: 32, marginRight: 8 }} />
            : <>
              {section.logo !== undefined &&
                <View layout={{ width: 42, height: 42, overflow: 'hidden', marginRight: 9 }} style={{ cornerRadius: 21, background: white }}>
                  <Photo url={section.logo} layout={fill} />
                </View>}
              <View layout={{ flex: 1 }}>
                {section.title !== undefined && <Text color={foreground} fontSize={14} fontWeight="bold" numberOfLines={1}>{section.title}</Text>}
                {section.subtitle !== undefined && <Text color={foreground} fontSize={12} fontWeight="semibold" numberOfLines={1}>{section.subtitle}</Text>}
              </View>
            </>}
          {section.wordmark !== undefined && section.subtitle !== undefined &&
            <View layout={{ flex: 1, alignItems: 'flex-end' }}>
              <Text color={foreground} numberOfLines={1} fontSize={12} fontWeight="semibold">{section.subtitle}</Text>
            </View>}
        </View>
        {children}
        {section.footerTitle !== undefined &&
          <View layout={{ height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}>
            <Text color={foreground} fontSize={22} fontWeight="bold" numberOfLines={1} layout={{ flex: 1 }}>{section.footerTitle}</Text>
            {shop !== undefined &&
              <Pressable onPress={() => actions.openShop(shop)} layout={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
                <View layout={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }} style={{ cornerRadius: 16, background: lightCover ? 0x00000013 : 0xffffff36 }}>
                  <Text color={foreground} fontSize={18} fontWeight="semibold">→</Text>
                </View>
              </Pressable>}
          </View>}
      </View>
      {section.badge !== undefined &&
        <View layout={{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <View layout={{ paddingHorizontal: 7, paddingVertical: 4 }} style={{ background: 0xcb3b20ff, cornerRadius: 12 }}>
            <Text color={white} fontSize={11} fontWeight="semibold">{section.badge}</Text>
          </View>
          {section.offerMinimum !== undefined && <Text color={white} layout={{ marginLeft: 4 }} fontSize={11}>{`on orders over ${section.offerMinimum}`}</Text>}
        </View>}
    </View>
  )
}

function ShelfView({ section, openProduct }: {
  section: ShelfSection
  openProduct: (product: FeedProduct) => void
}) {
  const tileSize = compactTileSize(section)
  const items = useMemo((): readonly ListItem<ShelfCellTypes>[] => {
    const seen = new Set<string>()
    const cells: ListItem<ShelfCellTypes>[] = []
    for (const card of section.cards) {
      const key = cardKey(card)
      if (seen.has(key)) continue
      seen.add(key)
      const cell: ListItem<ShelfCellTypes> = {
        key: key,
        type: 'card',
        data: card,
        width: section.compact ? tileSize + 8 : cardItemWidth(card),
      }
      cells.push(cell)
    }
    return cells
  }, [section, tileSize])
  const [source] = useState(() => {
    const source = createListDataSource<ShelfCellTypes>()
    source.replaceData(items)
    return source
  })
  const renderers = useMemo((): ListRenderers<ShelfCellTypes> => ({
    card: ({ item }) => section.compact
      ? <CompactProductTile card={item.data} size={tileSize} openProduct={openProduct} />
      : <FeedCardCell card={item.data} openProduct={openProduct} />,
  }), [section.compact, tileSize, openProduct])

  if (section.compact) {
    return (
      <CompactShelf section={section}>
        <List
          horizontal
          dataSource={source}
          renderers={renderers}
          estimatedItemSize={tileSize + 8}
          showsHorizontalScrollIndicator={false}
          contentPadding={{ left: 16, right: 8 }}
          layout={{ flex: 0, height: tileSize }}
        />
      </CompactShelf>
    )
  }

  const firstCard = section.cards[0]
  let listHeight = 224
  let estimated = 156
  if (firstCard !== undefined && firstCard.__typename === 'ActionCard') {
    const pill = firstCard.actionDisplayHints?.options.includes('PILL') === true
    if (pill) {
      listHeight = 44
      estimated = 128
    } else {
      listHeight = 170
      estimated = 352
    }
  }

  return (
    <View layout={{ marginBottom: 14 }}>
      {section.title !== undefined && (
        <Text fontSize={19} fontWeight="semibold" layout={{ marginBottom: 8, marginLeft: 4 }}>
          {section.title}
        </Text>
      )}
      <List
        dataSource={source}
        renderers={renderers}
        horizontal
        estimatedItemSize={estimated}
        contentPadding={{ left: 0, right: 4 }}
        layout={{ flex: 0, height: listHeight }}
      />
    </View>
  )
}

type PostSection = Extract<FeedSectionData, { kind: 'post' }>
type PostProducts = { product: FeedProduct }

function PostSectionView({ section, height, openProduct }: {
  section: PostSection
  height: number
  openProduct: (product: FeedProduct) => void
}) {
  const source = useMemo(() => {
    const dataSource = createListDataSource<PostProducts>()
    const items = section.products.map((product): ListItem<PostProducts> => ({
      type: 'product', key: product.id, data: product, width: 180,
    }))
    dataSource.replaceData(items)
    return dataSource
  }, [section.products])

  const renderers = useMemo((): ListRenderers<PostProducts> => ({
    product: ({ item }) => {
      const product = item.data
      const image = productImageUrl(product)
      const thumbnail = shopifyThumbnail(image, 46)
      return (
        <Pressable onPress={() => openProduct(product)}
          layout={{ height: 54, marginRight: 8, padding: 4, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}
          style={{ background: 0x15151bdc, cornerRadius: 12 }}>
          <View layout={{ width: 46, height: 46, overflow: 'hidden' }} style={{ cornerRadius: 9 }}>
            <Photo url={thumbnail} layout={fill} />
          </View>
          <View layout={{ flex: 1, paddingHorizontal: 8 }}>
            <Text numberOfLines={1} fontSize={12} fontWeight="semibold" color={white}>{product.title}</Text>
            <Text numberOfLines={1} fontSize={12} color={white}>{formatPrice(product)}</Text>
          </View>
        </Pressable>
      )
    },
  }), [openProduct])

  return (
    <View layout={{ height: height, marginBottom: 16, overflow: 'hidden' }} style={{ background: ink, cornerRadius: 24 }}>
      <Photo url={section.image} layout={fill} />
      <View layout={fill} style={{ background: {
        type: 'linear-gradient', colors: [0x00000077, 0x00000000, 0x00000000, 0x000000b8], locations: [0, 0.22, 0.64, 1],
      } }} />
      <View layout={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
        {section.logo !== undefined &&
          <View layout={{ width: 38, height: 38, marginRight: 10, overflow: 'hidden' }} style={{ background: white, cornerRadius: 19 }}>
            <Photo url={section.logo} layout={fill} />
          </View>}
        <View layout={{ flex: 1 }}>
          <Text numberOfLines={1} fontSize={16} fontWeight="bold" color={white}>{section.shop}</Text>
          {section.subtitle && <Text numberOfLines={1} fontSize={12} color={white}>{section.subtitle}</Text>}
        </View>
      </View>
      <View layout={{ flex: 1 }} />
      {section.caption && <Text layout={{ marginLeft: 16, marginRight: 16, marginBottom: 9 }} numberOfLines={2} fontSize={14} color={white}>{section.caption}</Text>}
      {section.products.length > 0 &&
        <List horizontal dataSource={source} renderers={renderers} estimatedItemSize={180}
          showsHorizontalScrollIndicator={false} contentPadding={{ left: 16, right: 8 }} layout={{ flex: 0, height: 54 }} />}
      {section.offer !== undefined &&
        <Text layout={{ marginTop: 10, marginLeft: 16, marginRight: 16 }} numberOfLines={1} fontSize={12} fontWeight="bold" color={white}>{section.offer}</Text>}
      <View layout={{ height: 16 }} />
    </View>
  )
}

function SingleSectionView({ section }: { section: FeedSectionData & { kind: 'single' } }) {
  const media = section.media[0]
  if (media === undefined || media.image === null) return null

  const title = media.title
  const subtitle = media.subtitle
  return (
    <View layout={{ height: 410, marginBottom: 14, overflow: 'hidden' }} style={{ background: surface, cornerRadius: 24 }}>
      <Photo url={media.image.url} layout={fill} />
      <View
        layout={fill}
        style={{ background: { type: 'linear-gradient', colors: [0x17151c00, 0x17151cdd], start: { x: 0, y: 0.55 }, end: { x: 0, y: 1 } } }}
      />
      <View layout={{ position: 'absolute', right: 16, bottom: 16, left: 16 }}>
        {title !== null && <Text color={white} fontSize={22} fontWeight="semibold">{title}</Text>}
        {subtitle !== null && <Text color={white} fontSize={13} layout={{ marginTop: 4 }}>{subtitle}</Text>}
      </View>
    </View>
  )
}

function coverCardRows(cards: readonly FeedCoverCard[]): FeedCoverCard[][] {
  const rows: FeedCoverCard[][] = []
  let row: FeedCoverCard[] = []
  for (const card of cards) {
    row.push(card)
    if (row.length === 2) {
      rows.push(row)
      row = []
    }
  }
  if (row.length > 0) rows.push(row)
  return rows
}

function CoverCardRow({ cards }: { cards: readonly FeedCoverCard[] }) {
  return (
    <View layout={{ flexDirection: 'row', marginBottom: 8 }}>
      {cards.map((card, columnIndex) => (
        <View
          key={card.curationCoverCardTitle}
          layout={{ flex: 1, height: 190, overflow: 'hidden', justifyContent: 'flex-end', padding: 12, marginRight: columnIndex === 0 ? 8 : 0 }}
          style={{ background: 0x1a1a1eff, cornerRadius: 18 }}
        >
          <Photo url={card.curationBackgroundMedia?.source.url} layout={fill} />
          <View
            layout={fill}
            style={{ background: { type: 'linear-gradient', colors: [0x17151c00, 0x17151cbb], start: { x: 0, y: 0.45 }, end: { x: 0, y: 1 } } }}
          />
          <Text color={white} fontSize={14} fontWeight="semibold" numberOfLines={1}>
            {card.curationCoverCardTitle}
          </Text>
        </View>
      ))}
    </View>
  )
}

function CoverCardsGrid({ cards }: { cards: readonly FeedCoverCard[] }) {
  const rows = coverCardRows(cards)
  return (
    <View layout={{ marginBottom: 6 }}>
      {rows.map((row, index) => <CoverCardRow key={index} cards={row} />)}
    </View>
  )
}

type HomeRows = {
  banner: ShopBanner
  continuation: string
  shelf: ShelfSection
  post: PostSection
  single: FeedSectionData & { kind: 'single' }
  covers: { cards: readonly FeedCoverCard[]; lastRow: boolean }
}

function FeedContinuation({ cursor, status, requestPage, refresh }: {
  cursor: string
  status: PageStatus
  requestPage: (cursor: string) => void
  refresh: () => void
}) {
  useEffect(() => {
    if (status === 'idle') requestPage(cursor)
  }, [cursor, status, requestPage])

  let content: ReactNode
  if (status === 'expired') content = <Pill label="Refresh feed" onPress={refresh} />
  else if (status === 'failed') content = <Pill label="Retry loading more shops" onPress={() => requestPage(cursor)} />
  else content = <Text color={muted} fontSize={13}>Loading more shops…</Text>
  return <View layout={{ height: 64, alignItems: 'center', justifyContent: 'center' }}>{content}</View>
}

function HomeFeed({ feed, firstPhoto, headerHeight, tabBarHeight, openProduct, pageStatus, requestPage, refresh }: {
  pageStatus: PageStatus
  refresh: () => void
  requestPage: (cursor: string) => void
  feed: ShopFeed
  firstPhoto: FirstPhoto | undefined
  headerHeight: number
  tabBarHeight: number
  openProduct: (product: FeedProduct) => void
}) {
  const insets = useSafeAreaInsets()
  const controller = useRootContext()
  const subscribeSize = useCallback((onChange: () => void) => {
    const subscription = controller.addOnSizeChangedListener(onChange)
    return subscription.remove
  }, [controller])
  const getPostHeight = useCallback(() => {
    const frame = controller.view.getFrame()
    const available = frame.height - insets.top - insets.bottom - headerHeight - tabBarHeight
    const portrait = (frame.width - 32) * 1.55
    return Math.max(0, Math.min(available, portrait))
  }, [controller, insets.top, insets.bottom, headerHeight, tabBarHeight])
  const postHeight = useSyncExternalStore(subscribeSize, getPostHeight)
  const [source] = useState(() => createListDataSource<HomeRows>({
    isContentEqualByType: {
      post: (old, next) => old.data === next.data && old.height === next.height,
      shelf: (old, next) => old.data === next.data,
      single: (old, next) => old.data === next.data,
      banner: (old, next) => old.data === next.data,
      covers: (old, next) => old.data.cards[0] === next.data.cards[0],
    },
  }))
  useLayoutEffect(() => {
    const items: ListItem<HomeRows>[] = []
    if (feed.banner !== undefined) {
      items.push({ type: 'banner', key: 'banner', data: feed.banner })
    }

    for (const [index, section] of feed.sections.entries()) {
      const key = `${section.id}-${index}`
      switch (section.kind) {
        case 'shelf':
          items.push({ type: 'shelf', key: key, data: section, continuesPreviousPage: section.continuesPreviousPage })
          break
        case 'post':
          items.push({ type: 'post', key: key, data: section, height: postHeight + 16 })
          break
        case 'single': {
          const media = section.media[0]
          if (media !== undefined && media.image !== null) {
            items.push({ type: 'single', key: key, data: section, height: 424 })
          }
          break
        }
        case 'covers': {
          const rows = coverCardRows(section.cards)
          for (const [rowIndex, cards] of rows.entries()) {
            const lastRow = rowIndex === rows.length - 1
            const height = lastRow ? 204 : 198
            items.push({ type: 'covers', key: `${key}-${rowIndex}`, data: { cards: cards, lastRow: lastRow }, height: height })
          }
          break
        }
      }
    }

    if (feed.nextCursor !== undefined) {
      items.push({ type: 'continuation', key: feed.nextCursor, data: feed.nextCursor, height: 64 })
    }
    source.replaceData(items)
  }, [source, feed, postHeight])

  const renderers = useMemo((): ListRenderers<HomeRows> => ({
    continuation: ({ item }) => <FeedContinuation cursor={item.data} status={pageStatus} requestPage={requestPage} refresh={refresh} />,
    banner: ({ item }) => <EventBanner banner={item.data} />,
    shelf: ({ item }) => item.data.elevated && !item.data.compact
      ? <ElevatedShelf key={item.key} section={item.data} openProduct={openProduct} />
      : <ShelfView key={item.key} section={item.data} openProduct={openProduct} />,
    post: ({ item }) => <PostSectionView section={item.data} height={postHeight} openProduct={openProduct} />,
    single: ({ item }) => <SingleSectionView section={item.data} />,
    covers: ({ item }) => (
      <View layout={{ marginBottom: item.data.lastRow ? 6 : 0 }}>
        <CoverCardRow cards={item.data.cards} />
      </View>
    ),
  }), [openProduct, pageStatus, requestPage, refresh, postHeight])

  return (
    <FirstPhotoContext.Provider value={firstPhoto}>
      <List
        dataSource={source}
        renderers={renderers}
        snapToItem
        estimatedItemSize={250}
        contentPadding={{ top: headerHeight + 4, right: 16, bottom: insets.bottom + tabBarHeight, left: 16 }}
      />
    </FirstPhotoContext.Provider>
  )
}

function coverCards(feed: ShopFeed): readonly FeedCoverCard[] {
  const cards: FeedCoverCard[] = []
  for (const section of feed.sections) {
    if (section.kind === 'covers') cards.push(...section.cards)
  }
  return cards
}

function ProductList({ products, openProduct }: {
  products: readonly FeedProduct[]
  openProduct: (product: FeedProduct) => void
}) {
  if (products.length === 0) return <Text fontSize={14} color={muted}>No products found.</Text>

  return (
    <View>
      {products.map(product => (
        <Pressable
          key={product.id}
          onPress={() => openProduct(product)}
          layout={{ padding: 8, marginBottom: 8, flexDirection: 'row', alignItems: 'center' }}
          style={{ background: surface, cornerRadius: 16 }}
        >
          <Photo url={productImageUrl(product)} layout={{ width: 66, height: 66 }} />
          <View layout={{ flex: 1, marginLeft: 12, marginRight: 6 }}>
            <Text fontSize={15} fontWeight="semibold">{product.title}</Text>
            <Text fontSize={13} color={muted} layout={{ marginTop: 5 }}>{formatPrice(product)}</Text>
          </View>
          <Text fontSize={17} color={muted}>›</Text>
        </Pressable>
      ))}
    </View>
  )
}

function ProductDetail({ product, saved, inBag, close, toggleSaved, toggleBag }: {
  product: FeedProduct
  saved: boolean
  inBag: boolean
  close: () => void
  toggleSaved: () => void
  toggleBag: () => void
}) {
  const saveLabel = saved ? 'Remove from saved' : 'Save'
  const bagLabel = inBag ? 'Remove from bag' : 'Add to bag'
  const original = product.originalPrice
  const rating = product.reviewAnalytics
  return (
    <ScrollView>
      <ScrollViewContent layout={{ padding: 14 }}>
        <View layout={{ alignItems: 'flex-start', marginBottom: 12 }}>
          <Pill label="‹ Back" onPress={close} />
        </View>
        <View layout={{ height: 355, marginBottom: 12, overflow: 'hidden' }} style={{ background: surface, cornerRadius: 22 }}>
          <Photo url={productImageUrl(product)} layout={fill} />
        </View>
        <Text fontSize={25} fontWeight="bold">{product.title}</Text>
        <Text color={muted} fontSize={14} layout={{ marginTop: 5 }}>{product.shop.name}</Text>
        <View layout={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          <Text fontSize={18} fontWeight="semibold">{formatPrice(product)}</Text>
          {original !== undefined && original !== null && (
            <Text fontSize={13} color={muted} layout={{ marginLeft: 8 }}>
              {`Was ${formatMoney(original)}`}
            </Text>
          )}
          {rating !== undefined && rating !== null && (
            <Text fontSize={13} color={muted} layout={{ marginLeft: 12 }}>
              {`★ ${rating.averageRating.toFixed(1)} (${rating.count})`}
            </Text>
          )}
        </View>
        <View layout={{ flexDirection: 'row', marginTop: 12, marginBottom: 12 }}>
          <Pill label={bagLabel} onPress={toggleBag} selected={inBag} />
          <View layout={{ marginLeft: 8 }}>
            <Pill label={saveLabel} onPress={toggleSaved} selected={saved} />
          </View>
        </View>
      </ScrollViewContent>
    </ScrollView>
  )
}

function PageLayout({ home, children, header, floatingHeader, tabBarHeight }: {
  home: boolean
  children: ReactNode
  header?: ReactNode
  floatingHeader: boolean
  tabBarHeight: number
}) {
  const insets = useSafeAreaInsets()
  return (
    <View
      layout={{ flex: 1, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
      style={{ background: home ? homeBackground : white }}
    >
      {floatingHeader ? null : header}
      {home ? children : (
        <ScrollView layout={{ flex: 1 }}>
          <ScrollViewContent layout={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: insets.bottom + tabBarHeight }}>
            {children}
          </ScrollViewContent>
        </ScrollView>
      )}
      <View
        isUserInteractionEnabled={false}
        layout={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: insets.bottom + (android ? 16 : 0) }}
        style={{
          background: {
            type: 'linear-gradient',
            colors: [0xfdfdfd00, 0xfdfdfd0d, 0xfdfdfd3b, 0xfdfdfdbe, 0xfdfdfde3, 0xfdfdfde8, 0xfdfdfde8],
            locations: [0, 0.10, 0.22, 0.46, 0.60, 0.66, 1],
          },
        }}
      />
      {floatingHeader && (
        <View layout={{ position: 'absolute', top: insets.top, left: insets.left, right: insets.right }}>
          <View
            isUserInteractionEnabled={false}
            layout={{ position: 'absolute', top: 0, right: 0, bottom: -10, left: 0 }}
            style={{
              background: {
                type: 'linear-gradient',
                colors: [homeBackground, 0xf7f7f75c, 0xf7f7f7de, 0xf7f7f700],
                locations: [0, 0.3, 0.74, 1],
              },
            }}
          />
          {header}
        </View>
      )}
    </View>
  )
}

export function ShopScreen({ onClose }: { onClose?: () => void } = {}) {
  const insets = useSafeAreaInsets()
  const tabBarHeight = android && onClose === undefined ? 64 : 0
  const [state, setState] = useState<FeedState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [homePage, setHomePage] = useState<HomePage>('Home')
  const [query, setQuery] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<FeedProduct>()
  const [saved, setSaved] = useState<readonly FeedProduct[]>([])
  const [bag, setBag] = useState<readonly FeedProduct[]>([])

  const toggleSaved = useCallback((product: FeedProduct) => {
    setSaved(current => {
      const exists = current.some(item => item.id === product.id)
      return exists ? current.filter(item => item.id !== product.id) : [...current, product]
    })
  }, [])
  const openShop = useCallback((name: string) => {
    setQuery(name)
    setHomePage('Search')
  }, [])
  const shelfActions = useMemo(() => ({ saved: saved, toggleSaved: toggleSaved, openShop: openShop }), [saved, toggleSaved, openShop])

  const receiveFeed = useEffectEvent((firstPage: ShopFeed) => {
    const sections = appendFeedSections([], firstPage.sections)
    const feed = { ...firstPage, sections: sections }
    const firstPhoto = startFirstPhoto(feed)
    setState({ status: 'ready', feed: feed, firstPhoto: firstPhoto, nextPage: 'idle' })
  })

  useEffect(() => {
    let active = true
    const request = loadShopFeed(undefined, androidFeedSession)
    void request.then(
      feed => {
        if (active) receiveFeed(feed)
      },
      (error: unknown) => {
        if (active) {
          console.warn('Could not load the Shop feed', error)
          setState({ status: 'failed' })
        }
      },
    )
    return () => { active = false }
  }, [attempt])

  const requestPage = useCallback((cursor: string) => {
    setState(current => {
      if (current.status !== 'ready' || current.feed.nextCursor !== cursor || current.nextPage === 'loading') return current
      return { ...current, nextPage: 'loading' }
    })
  }, [])

  const loadingCursor = state.status === 'ready' && state.nextPage === 'loading' ? state.feed.nextCursor : undefined
  useEffect(() => {
    if (loadingCursor === undefined) return
    let active = true
    const request = loadShopFeed(loadingCursor, androidFeedSession)
    void request.then(page => {
      if (!active) return
      setState(current => {
        if (current.status !== 'ready' || current.feed.nextCursor !== loadingCursor) return current
        const sections = appendFeedSections(current.feed.sections, page.sections)
        const feed = { ...current.feed, sections: sections, nextCursor: page.nextCursor }
        return { ...current, feed: feed, nextPage: 'idle' }
      })
    }, (error: unknown) => {
      if (!active) return
      const status = error instanceof FeedSessionExpired ? 'expired' : 'failed'
      setState(current => {
        if (current.status !== 'ready' || current.feed.nextCursor !== loadingCursor) return current
        return { ...current, nextPage: status }
      })
    })
    return () => { active = false }
  }, [loadingCursor])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt(value => value + 1)
  }, [])

  const openProduct = useCallback((product: FeedProduct) => {
    setSelectedProduct(product)
  }, [])

  function renderTab({ route, navigation }: { route: { name: keyof ShopTabs }; navigation: TabNavigationProp<ShopTabs> }) {
    const page = route.name === 'Home' ? homePage : route.name
    const goHome = () => {
      setHomePage('Home')
      navigation.jumpTo('Home')
    }
    let content: ReactNode
    if (page === 'Orders') {
      content = (
        <>
          <Text fontSize={25} fontWeight="bold">Orders</Text>
          <Text fontSize={13} color={muted} layout={{ marginBottom: 12 }}>Sample shipments</Text>
          <OrderStrip onPress={goHome} />
        </>
      )
    } else if (page === 'Saved' || page === 'Bag') {
      const products = page === 'Saved' ? saved : bag
      const empty = page === 'Saved' ? 'Save products to find them here.' : 'Your bag is empty.'
      content = (
        <>
          <Text fontSize={25} fontWeight="bold" layout={{ marginBottom: 12 }}>{page}</Text>
          {products.length > 0
            ? <ProductList products={products} openProduct={openProduct} />
            : <Text fontSize={14} color={muted}>{empty}</Text>}
        </>
      )
    } else if (state.status === 'loading') {
      if (page === 'Home') {
        content = <HomeFeedPlaceholder />
      } else {
        content = (
          <View layout={{ height: 638, alignItems: 'center', justifyContent: 'center' }} style={{ background: surface, cornerRadius: 24 }}>
            <Text color={muted} fontSize={13}>Loading the Shop feed…</Text>
          </View>
        )
      }
    } else if (state.status === 'failed') {
      content = (
        <View layout={{ alignItems: 'flex-start' }}>
          <Text layout={{ marginBottom: 12 }}>Couldn’t load the Shop feed.</Text>
          <Pill label="Try again" onPress={retry} />
        </View>
      )
    } else if (page === 'Home') {
      content = (
        <HomeFeed
          feed={state.feed}
          firstPhoto={state.firstPhoto}
          pageStatus={state.nextPage}
          refresh={retry}
          requestPage={requestPage}
          tabBarHeight={tabBarHeight}
          headerHeight={onClose === undefined ? homeHeaderHeight : homeHeaderHeight + 35}
          openProduct={openProduct}
        />
      )
    } else if (page === 'Search') {
      const trimmed = query.trim()
      const normalized = trimmed.toLowerCase()
      const products = feedProducts(state.feed).filter(product => {
        const title = product.title.toLowerCase()
        const shop = product.shop.name.toLowerCase()
        return title.includes(normalized) || shop.includes(normalized)
      })
      content = (
        <>
          <TextInput
            defaultValue={query}
            placeholder="Search products"
            onTextChanged={change => setQuery(change.text)}
            layout={{ paddingHorizontal: 14, height: 43, marginBottom: 12 }}
            style={{ background: surface, cornerRadius: 22 }}
          />
          <ProductList products={products} openProduct={openProduct} />
        </>
      )
    } else {
      content = (
        <>
          <Text fontSize={25} fontWeight="bold" layout={{ marginBottom: 12 }}>Collections</Text>
          <CoverCardsGrid cards={coverCards(state.feed)} />
        </>
      )
    }

    let header: ReactNode
    if (page === 'Home') {
      header = (
        <>
          {onClose && <Pill label="‹ Examples" onPress={onClose} />}
          <HomeHeader onSearch={() => setHomePage('Search')} onSaved={() => setHomePage('Saved')} />
        </>
      )
    } else if (page === 'Search' || page === 'Saved') {
      header = <View layout={{ alignItems: 'flex-start', marginLeft: 12 }}><Pill label="‹ Home" onPress={goHome} /></View>
    }
    const home = page === 'Home'
    const floatingHeader = home && state.status === 'ready'
    return <PageLayout tabBarHeight={tabBarHeight} home={home} floatingHeader={floatingHeader} header={header}>{content}</PageLayout>
  }

  let detail: ReactNode
  if (selectedProduct !== undefined) {
    const isSaved = saved.some(product => product.id === selectedProduct.id)
    const inBag = bag.some(product => product.id === selectedProduct.id)
    detail = (
      <View layout={{ ...fill, paddingTop: insets.top, paddingBottom: insets.bottom }} style={{ background: white }}>
        <ProductDetail
          product={selectedProduct}
          saved={isSaved}
          inBag={inBag}
          close={() => setSelectedProduct(undefined)}
          toggleSaved={() => toggleSaved(selectedProduct)}
          toggleBag={() => {
            const next = inBag ? bag.filter(product => product.id !== selectedProduct.id) : [...bag, selectedProduct]
            setBag(next)
          }}
        />
      </View>
    )
  }

  const bagBadge = bag.length > 0 ? bag.length : undefined
  return (
    <ShelfActionsContext.Provider value={shelfActions}>
      <NavigationContainer>
        <View layout={{ flex: 1 }}>
          <Tabs.Navigator initialRouteName="Home">
            <Tabs.Screen name="Home" options={tabOptions.Home}>{renderTab}</Tabs.Screen>
            <Tabs.Screen name="Orders" options={tabOptions.Orders}>{renderTab}</Tabs.Screen>
            <Tabs.Screen name="Collections" options={tabOptions.Collections}>{renderTab}</Tabs.Screen>
            <Tabs.Screen name="Bag" options={{ ...tabOptions.Bag, tabBarBadge: bagBadge }}>{renderTab}</Tabs.Screen>
          </Tabs.Navigator>
          {detail}
        </View>
      </NavigationContainer>
    </ShelfActionsContext.Provider>
  )
}
