import type { Plugin } from 'rolldown'
import { transform } from 'rolldown/utils'

export const refreshPlugin: Plugin = {
  name: 'nitro-react-refresh',
  async transform(source, id) {
    if (id.includes('/node_modules/') || !/\.[jt]sx?$/.test(id)) return
    const result = await transform(id, source, {
      jsx: { runtime: 'automatic', development: true, refresh: true },
    })
    if (result.errors.length) throw new Error(result.errors.map((error) => error.message).join('\n'))
    return `
const $RefreshReg$ = (type, name) => globalThis.__reactRefresh.register(type, ${JSON.stringify(id)} + ' ' + name);
const $RefreshSig$ = globalThis.__reactRefresh.createSignatureFunctionForTransform;
${result.code}`
  },
}
