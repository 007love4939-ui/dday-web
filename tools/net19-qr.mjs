/** Build a standalone browser module from npm's bundled MIT QRCode-JS. */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const base=process.argv[2]||join(dirname(process.execPath),'node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode')
let code='// Adapted for ES modules and bundled locally for Judgement V19.\n'
code+='// QRCode for JavaScript, Copyright (c) 2009 Kazuhiko Arase, MIT.\n'
code+='// See net19-qr-license.txt for the license.\n'
code+='const factories={}\n'
for(const name of readdirSync(base).filter(n=>n.endsWith('.js')).sort()){
  const src=readFileSync(join(base,name),'utf8').trim()
  code+='factories["./'+name.slice(0,-3)+'"]=function(module,require){\n'+src+'\n}\n'
}
code+='const store=new Map()\nfunction load(id){if(!store.has(id)){const module={exports:{}};store.set(id,module);factories[id](module,load)}return store.get(id).exports}\n'
code+='export function qrMatrix(value){const QR=load("./index");const qr=new QR(0,load("./QRErrorCorrectLevel").M);qr.addData(value);qr.make();return qr.modules}\n'
writeFileSync(fileURLToPath(new URL('../public/net19-qr.js',import.meta.url)),code)
