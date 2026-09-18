import { bundle } from './bundle'

await bundle(process.argv[2], process.argv[3], process.argv[4] === 'debug')
