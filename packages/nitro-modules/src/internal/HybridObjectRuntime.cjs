// @ts-check

const { NitroModules } = require('../NitroModules')

/** @type {import('./HybridObjectTypes').HybridObjectModule} */
module.exports = {
  get HybridObject() {
    /** @type {import('./HybridObjectTypes').HybridObjectConstructor} */
    const value = NitroModules.getHybridClass('HybridObject')
    Object.defineProperty(this, 'HybridObject', { value: value, enumerable: true })
    return value
  },
}
