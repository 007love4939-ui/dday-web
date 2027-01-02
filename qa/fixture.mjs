// Local integration fixtures. All servers and browser contexts belong to this process.
import { access, mkdir, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import { networkInterfaces, homedir } from 'node:os'
import assert from 'node:assert/strict'
import WebSocket from 'ws'

export const root = dirname(dirname(fileURLToPath(import.meta.url)))
export const artifacts = join(root, 'qa', 'results')
await mkdir(artifacts, { recursive: true })
export async function save(name, obj) {
  await writeFile(join(artifacts, name + '.json'), JSON.stringify(obj, null, 2) + '\n')
}
async function freePort() {
  const srv = createServer()
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const { port } = srv.address()
  await new Promise(res => srv.close(res))
  return port
}
export async function withServer(run, { lan = false } = {}) {
  const port = await freePort()
  const ip = Object.values(networkInterfaces()).flat().find(n => n.family === 'IPv4' && !n.internal &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(n.address))?.address
  const url = 'http://127.0.0.1:' + port
  const onLan = lan && ip ? 'http://' + ip + ':' + port : null
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, JUDGEMENT_RANK_URL:'', JUDGEMENT_RANK_FILE:':memory:', HOST: lan ? '0.0.0.0' : '127.0.0.1', PORT: String(port) },
    cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
  })
  let log = ''
  child.stdout.on('data', data => { log += data })
  child.stderr.on('data', data => { log += data })
  try {
    const end = Date.now() + 12000
    while (Date.now() < end && child.exitCode === null) {
      try {
        const response = await fetch(url + '/vendor/three-LICENSE.txt', { signal: AbortSignal.timeout(1000) })
        await response.arrayBuffer()
        return await run({ url, onLan })
      } catch (e) {
        if (!(e instanceof TypeError && e.cause?.code === 'ECONNREFUSED')) throw e
      }
      await delay(75)
    }
    throw new Error('Temporary server was not ready within 12s')
  } catch (error) {
    if (log.trim()) console.error(log.trim().slice(-2000))
    throw error
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exit = once(child, 'exit')
      child.kill()
      await exit
    }
  }
}

export async function connect(base) {
  const ws = new WebSocket(base.replace(/^http/,'ws') + '/ws', { origin: base })
  const messages = []
  let woke, err
  ws.on('message', data => {
    messages.push(JSON.parse(data))
    if (messages.length > 120) messages.shift()
    woke?.()
  })
  ws.on('error', e => { err = e; woke?.() })
  ws.on('close', () => { err = new Error('Unexpected socket close'); woke?.() })
  await once(ws, 'open')
  const send = (type, props = {}) => ws.send(JSON.stringify({ type, ...props }))
  const take = async (type, ok = () => true, timeout = 9000) => {
    const until = Date.now() + timeout
    while (Date.now() < until) {
      const index = messages.findIndex(m => m.type === type && ok(m))
      if (index >= 0) return messages.splice(index, 1)[0]
      if (err) throw err
      await new Promise(done => {
        const timer = setTimeout(done, Math.max(1, until - Date.now()))
        woke = () => {clearTimeout(timer); done()}
      })
    }
    assert.fail('Did not receive ' + type + ' | ' + messages.map(m => m.type === 'error' ? m.message : m.type).slice(-10).join(', '))
  }
  return { send, take, clear: () => messages.splice(0), close: () => ws.terminate() }
}

const req = createRequire(import.meta.url)
function localModule(name) {
  try { return req(name) } catch {
    return req(join(homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', name))
  }
}
export async function chromium(extraArgs=[]) {
  const { chromium } = localModule('playwright')
  const cache = join(homedir(), 'AppData', 'Local', 'ms-playwright')
  const bins = await readdir(cache).catch(() => [])
  const guesses = [process.env.CHROME_PATH, chromium.executablePath(),
    ...bins.filter(n => /^chromium-\d+$/.test(n)).sort().reverse().map(n => join(cache, n, 'chrome-win64', 'chrome.exe')),
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean)
  let executablePath
  for (const guess of guesses) {
    if (await access(guess).then(() => true, () => false)) { executablePath = resolve(guess); break }
  }
  return chromium.launch({ executablePath, headless: true, args: [...extraArgs, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] })
}

export async function watch(page) {
  const issues = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => issues.push('uncaught ' + e.stack))
  page.on('console', m => { if (m.type() === 'error') issues.push(m.text().slice(0, 350)) })
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) issues.push(r.status() + ' ' + r.url()) })
  page.on('requestfailed', r => {
    if (!r.failure()?.errorText?.includes('ERR_ABORTED')) issues.push(r.failure()?.errorText + ' ' + r.url())
  })
  return issues
}

export async function shot(page, name, locator = null) {
  const path = join(artifacts, name + '.png')
  const bytes = await (locator || page).screenshot({path, animations: 'disabled', timeout: 25000})
  const {PNG} = localModule('pngjs')
  const { data, width, height } = PNG.sync.read(bytes)
  const colors = new Set()
  for (let i = 0; i < data.length; i += 4 * 17) colors.add((data[i] >> 3) * 1024 + (data[i+1] >> 3) * 32 + (data[i+2] >> 3))
  assert(colors.size >= 40, name + ' screenshot may be blank (' + colors.size + ' quantised colours)')
  return { name, width, height, colors: colors.size }
}
