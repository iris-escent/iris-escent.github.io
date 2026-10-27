import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import sharp from 'sharp'

import { pieces, type PieceConfig } from '../components/about/puzzle'

/** Local development only. No write API is shipped to GitHub Pages. */
export default function aboutPuzzleEditor(): AstroIntegration {
  let root: URL
  let writes = Promise.resolve()
  return {
    name: 'about-puzzle-editor',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = config.root
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/__about-puzzle', async (req, res) => {
          const send = (code: number, body: object) => {
            res.writeHead(code, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify(body))
          }
          const address = req.socket.remoteAddress
          if (
            !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '') ||
            req.headers.origin !== `http://${req.headers.host}`
          )
            return send(403, { error: '只能从本机预览页面保存。' })
          if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
            return send(405, { error: '不支持的请求。' })
          try {
            const chunks: Buffer[] = []
            let length = 0
            for await (const chunk of req) {
              length += chunk.length
              if (length > 7 * 1024 * 1024) {
                send(413, { error: '图片过大，请选择小于 5 MB 的图片。' })
                return
              }
              chunks.push(Buffer.from(chunk))
            }
            const data = JSON.parse(Buffer.concat(chunks).toString())
            if (
              !pieces.some((p) => p.id === data.id) ||
              typeof data.lit !== 'boolean' ||
              typeof data.label !== 'string' ||
              data.label.length > 80
            )
              return send(400, { error: '拼图配置无效。' })
            let photo: Buffer | undefined
            if (data.image !== undefined) {
              if (
                typeof data.image !== 'string' ||
                !/^data:image\/(png|jpeg|webp);base64,/.test(data.image)
              )
                return send(400, { error: '支持 PNG、JPEG、WebP 图片。' })
              const bytes = Buffer.from(data.image.split(',')[1], 'base64')
              if (bytes.length > 5 * 1024 * 1024) return send(413, { error: '图片请小于 5 MB。' })
              photo = await sharp(bytes, { limitInputPixels: 40_000_000 })
                .rotate()
                .resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
                .webp({ quality: 85 })
                .toBuffer()
            }
            const update = writes.then(async () => {
              const path = fileURLToPath(new URL('src/data/about-puzzle.json', root))
              const current: Record<string, PieceConfig> = JSON.parse(await readFile(path, 'utf8'))
              const item: PieceConfig = { ...current[data.id], lit: data.lit, label: data.label }
              if (data.removeImage) delete item.image
              else if (photo) {
                const folder = new URL('public/images/about/', root)
                await mkdir(folder, { recursive: true })
                // Content names avoid stale image caches after replacing a piece.
                const hash = createHash('sha256').update(photo).digest('hex').slice(0, 12)
                const name = `piece-${data.id}-${hash}.webp`
                await writeFile(new URL(name, folder), photo)
                item.image = `/images/about/${name}`
              }
              current[data.id] = item
              await writeFile(`${path}.tmp`, JSON.stringify(current, null, 2) + '\n')
              await rename(`${path}.tmp`, path)
            })
            writes = update.catch(() => {})
            await update
            send(200, { ok: true })
          } catch (error) {
            console.error('[about-puzzle-editor]', error)
            send(400, { error: '保存失败，请检查图片格式后重试。' })
          }
        })
      }
    }
  }
}
