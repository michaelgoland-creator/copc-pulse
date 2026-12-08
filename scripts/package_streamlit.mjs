import { cp, readFile, writeFile, mkdir } from 'node:fs/promises'

const dist = new URL('../dist-streamlit/', import.meta.url)
const output = new URL('../static/', import.meta.url)
const index = await readFile(new URL('index.html', dist), 'utf8')
const html = await Promise.all(index.split('\n').map(async (line) => {
  const script = line.match(/<script type="module"[^>]*src="\/app\/static\/(assets\/[^"]+\.js)"/)
  if (script) {
    const source = await readFile(new URL(script[1], dist), 'utf8')
    return `    <script type="module">${source.replace(/<\/script/gi, '<\\/script')}</script>`
  }
  const stylesheet = line.match(/<link rel="stylesheet"[^>]*href="\/app\/static\/(assets\/[^"]+\.css)"/)
  if (stylesheet) {
    const source = await readFile(new URL(stylesheet[1], dist), 'utf8')
    return `    <style>${source}</style>`
  }
  return line
}))

if (!html.some((line) => line.startsWith('    <script type="module">'))
    || !html.some((line) => line.startsWith('    <style>'))) {
  throw new Error('Vite output is missing the JavaScript or CSS entry point.')
}

await mkdir(output, { recursive: true })
await writeFile(new URL('index.html', output), html.join('\n'))
await cp(new URL('favicon.svg', dist), new URL('favicon.svg', output))
