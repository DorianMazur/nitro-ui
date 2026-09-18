export type LazyJSON = Record<string | number | symbol, unknown> & { __lazyJSONTag?: never }
