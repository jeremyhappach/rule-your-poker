// Offline validation only. Publication is restricted to the signed-in Admin panel.
import {readFileSync} from 'node:fs'
import {validate} from '../../server/hillCountry/import.mjs'
const course=JSON.parse(readFileSync(process.argv[2],'utf8'))
const verified=validate(course)
console.log(verified.name,verified.version,verified.hash)
