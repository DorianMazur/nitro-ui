import { bundle } from './bundle'

const [entry, file, mode] = process.argv.slice(2)
const debug = mode === 'debug'
await bundle(debug ? `${import.meta.dir}/client.ts` : entry!, file!, debug)
