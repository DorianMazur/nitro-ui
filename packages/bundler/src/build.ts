import { bundle } from './bundle'

const [entry, file, mode] = process.argv.slice(2)
await bundle(mode === 'debug' ? `${import.meta.dir}/client.ts` : entry, file, mode === 'debug')
