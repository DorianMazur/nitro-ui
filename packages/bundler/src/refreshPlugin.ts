import type { Plugin } from 'rolldown'
import { transform } from 'rolldown/utils'

export const refreshPlugin: Plugin = {
  name: 'nitro-react-refresh',
  async transform(source, id) {
    if (id.includes('/node_modules/') === true || /\.[jt]sx?$/.test(id) === false) return
    // React uses component IDs and hook signatures to decide which state survives.
    const { code, errors } = await transform(id, source, {
      jsx: { runtime: 'automatic', development: true, refresh: true },
    })
    if (errors.length > 0) this.error(errors.map((error) => error.message).join('\n'))
    return `
const $RefreshReg$ = (type, name) => globalThis.__reactRefresh.register(type, ${JSON.stringify(id)} + ' ' + name);
const $RefreshSig$ = globalThis.__reactRefresh.createSignatureFunctionForTransform;
${code}`
  },
}
