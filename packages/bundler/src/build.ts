import { bundleApp } from './bundle'

const [entry, file] = process.argv.slice(2)
if (!entry || !file) throw new Error('Expected an app entry and output file.')
await bundleApp(entry, file)
