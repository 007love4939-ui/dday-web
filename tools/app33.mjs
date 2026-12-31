import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
const sharp=createRequire(import.meta.url)('sharp')
const art=await readFile('tools/app33.svg','utf8')
for(const n of [180,192,512,'mask']){
 const icon=n==='mask'?art.replace('id="crest"','transform="translate(66.56 66.56) scale(.74)"'):art
 const size=n==='mask'?512:n
 await sharp(Buffer.from(icon),{density:216}).resize(size,size).removeAlpha().png({compressionLevel:9}).toFile('public/app33-'+n+'.png')
}
