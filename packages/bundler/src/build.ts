import { bundle } from './bundle'

const [entry, file, mode] = process.argv.slice(2)
const debug = mode === 'debug'
// Debug builds embed the dev client, which downloads the app bundle.
await bundle(debug ? `${import.meta.dir}/client.ts` : entry!, file!, debug)
