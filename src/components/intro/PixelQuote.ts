export const introQuote =
  'How much better to sit\n' +
  'by myself like the solitary seabird\n' +
  'that opens its wings on the stake.\n' +
  'Let me sit here for ever with bare things,\n' +
  'this coffee cup, this knife, this fork,\n' +
  'things in themselves, myself being myself.'

export const introAuthor = '— Virginia Woolf'

interface Glyph {
  image: HTMLCanvasElement
  width: number
  height: number
}

interface Letter {
  character: string
  x: number
  y: number
  index: number
  row: number
}

/** Rasterize a local monospace font into separate translucent rectangular tiles. */
export function createPixelQuote(canvas: HTMLCanvasElement, options: { reducedMotion: boolean }) {
  const context = canvas.getContext('2d')
  if (!context) return null

  const openingDuration = 6000
  const duration = options.reducedMotion ? 8000 : openingDuration + 5000
  const started = performance.now()
  const glyphs = new Map<string, Glyph>()
  const lines = new Map<number, Glyph>()
  let authorImage: Glyph | undefined
  let width = 0
  let height = 0
  let fontSize = 24
  let advance = 14
  let lineHeight = 40
  let originX = 0
  let originY = 0
  const authorScale = 0.86
  let authorX = 0
  let authorY = 0
  let letters: Letter[] = []
  let rowCount = 1

  const hash = (value: number) => {
    const n = Math.sin(value * 127.1 + 311.7) * 43758.5453
    return n - Math.floor(n)
  }

  const glyph = (character: string): Glyph => {
    const cached = glyphs.get(character)
    if (cached) return cached
    const glyphWidth = Math.ceil(advance + 4)
    const glyphHeight = Math.ceil(fontSize * 1.45)
    const resolution = 3
    const mask = document.createElement('canvas')
    mask.width = glyphWidth * resolution
    mask.height = glyphHeight * resolution
    const maskContext = mask.getContext('2d')!
    maskContext.scale(resolution, resolution)
    maskContext.font = `400 ${fontSize}px Consolas, "Cascadia Mono", "Liberation Mono", monospace`
    maskContext.textBaseline = 'top'
    maskContext.fillStyle = 'white'
    maskContext.fillText(character, 1, 1)
    const pixels = maskContext.getImageData(0, 0, mask.width, mask.height).data

    const image = document.createElement('canvas')
    image.width = glyphWidth * 2
    image.height = glyphHeight * 2
    const imageContext = image.getContext('2d')!
    imageContext.scale(2, 2)
    const cellWidth = fontSize >= 24 ? 1.65 : 1.35
    const cellHeight = fontSize >= 24 ? 2.1 : 1.75
    for (let y = 0; y < glyphHeight - 2; y += cellHeight) {
      for (let x = 0; x < glyphWidth - 2; x += cellWidth) {
        let coverage = 0
        let samples = 0
        for (let sy = Math.floor(y * resolution); sy < (y + cellHeight) * resolution; sy += 2) {
          for (let sx = Math.floor(x * resolution); sx < (x + cellWidth) * resolution; sx += 2) {
            if (sy < mask.height && sx < mask.width) {
              coverage += pixels[(sy * mask.width + sx) * 4 + 3] / 255
              samples += 1
            }
          }
        }
        const alpha = coverage / Math.max(samples, 1)
        if (alpha < 0.12) continue
        const tileWidth = cellWidth * 0.72
        const tileHeight = cellHeight * 0.68
        imageContext.fillStyle = `rgba(105, 133, 157, ${alpha * 0.3})`
        imageContext.fillRect(x + 0.8, y + 1.6, tileWidth, tileHeight)
        imageContext.fillStyle = `rgba(222, 232, 238, ${Math.min(alpha * 1.25, 0.88)})`
        imageContext.shadowColor = 'rgba(194, 213, 229, 0.2)'
        imageContext.shadowBlur = 0.7
        imageContext.fillRect(x, y, tileWidth, tileHeight)
        imageContext.shadowBlur = 0
      }
    }
    const result = { image, width: glyphWidth, height: glyphHeight }
    glyphs.set(character, result)
    return result
  }

  const line = (row: number): Glyph => {
    const cached = lines.get(row)
    if (cached) return cached
    const rowLetters = letters.filter((letter) => letter.row === row)
    const lineWidth = Math.ceil(Math.max(...rowLetters.map((letter) => letter.x + advance), 1) + 4)
    const lineHeight = Math.ceil(fontSize * 1.45)
    const image = document.createElement('canvas')
    image.width = lineWidth * 2
    image.height = lineHeight * 2
    const lineContext = image.getContext('2d')!
    lineContext.scale(2, 2)
    for (const letter of rowLetters) {
      if (letter.character === ' ') continue
      const tile = glyph(letter.character)
      lineContext.globalAlpha = 0.68 + hash(letter.index) * 0.18
      lineContext.drawImage(tile.image, letter.x, 0, tile.width, tile.height)
    }
    const result = { image, width: lineWidth, height: lineHeight }
    lines.set(row, result)
    return result
  }

  const author = (): Glyph => {
    if (authorImage) return authorImage
    const authorWidth = Math.ceil(introAuthor.length * advance + 4)
    const authorHeight = Math.ceil(fontSize * 1.45)
    const image = document.createElement('canvas')
    image.width = authorWidth * 2
    image.height = authorHeight * 2
    const authorContext = image.getContext('2d')!
    authorContext.scale(2, 2)
    Array.from(introAuthor).forEach((character, index) => {
      if (character === ' ') return
      const tile = glyph(character)
      authorContext.globalAlpha = 0.68 + hash(index) * 0.18
      authorContext.drawImage(tile.image, index * advance, 0, tile.width, tile.height)
    })
    authorImage = { image, width: authorWidth, height: authorHeight }
    return authorImage
  }

  const resize = (nextWidth: number, nextHeight: number) => {
    width = nextWidth
    height = nextHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    fontSize =
      width < 640
        ? Math.max(16, Math.min(width * 0.045, 20))
        : Math.max(21, Math.min(width * 0.019, 30))
    const measuring = document.createElement('canvas').getContext('2d')!
    measuring.font = `400 ${fontSize}px Consolas, "Cascadia Mono", "Liberation Mono", monospace`
    advance = measuring.measureText('M').width + fontSize * 0.055
    lineHeight = fontSize * 1.85
    originX = width < 640 ? Math.max(24, width * 0.065) : width * 0.11
    const availableWidth = Math.min(width - originX - (width < 640 ? 24 : width * 0.12), 1020)
    const columns = Math.max(1, Math.floor(availableWidth / advance))
    letters = []
    let column = 0
    let row = 0
    let index = 0
    // Word wrapping retains every character and the source's sentence breaks.
    for (const token of introQuote.match(/\n|[^\S\n]+|[^\s]+/g) || []) {
      if (token === '\n') {
        row += 1
        column = 0
        index += 1
        continue
      }
      if (token.trim() && column > 0 && column + token.length > columns) {
        row += 1
        column = 0
      }
      for (const character of token) {
        if (character !== ' ' && column >= columns) {
          row += 1
          column = 0
        }
        if (character === ' ' && column === 0) {
          index += 1
          continue
        }
        letters.push({ character, x: column * advance, y: row * lineHeight, index, row })
        column += 1
        index += 1
      }
    }
    const quoteHeight = row * lineHeight + fontSize * 1.4
    rowCount = row + 1
    const textWidth = Math.max(
      ...letters.filter((letter) => letter.character !== ' ').map((letter) => letter.x + advance)
    )
    authorX = Math.max(0, textWidth - introAuthor.length * advance * authorScale)
    const baseAuthorY = quoteHeight + fontSize * 0.9
    authorY = baseAuthorY + Math.min(Math.max(height * 0.075, 36), 96)
    const blockHeight = authorY + fontSize * 1.45 * authorScale
    const baseBlockHeight = baseAuthorY + fontSize * 1.45 * authorScale
    originY = Math.max(24, (height - baseBlockHeight) * 0.46)
    // Fit short landscape screens without changing the chosen line breaks.
    const scale = Math.min(1, (height - 48) / blockHeight)
    originY = Math.min(originY, Math.max(24, height - blockHeight * scale - 24))
    context.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0)
    originX /= scale
    originY /= scale
    glyphs.clear()
    lines.clear()
    authorImage = undefined
  }

  const draw = (now: number) => {
    const elapsed = Math.max(0, now - started)
    // Clear in physical pixels even when fitting a short landscape viewport.
    context.save()
    context.resetTransform()
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.restore()

    const lineFadeDuration = 1100
    const stagger = Math.min(
      lineFadeDuration * 0.62,
      (openingDuration - 300 - lineFadeDuration) / Math.max(rowCount - 1, 1)
    )
    for (let row = 0; row < rowCount; row += 1) {
      const progress = options.reducedMotion
        ? 1
        : Math.min(1, Math.max(0, (elapsed - 300 - row * stagger) / lineFadeDuration))
      if (progress === 0) continue
      const tile = line(row)
      const y = originY + row * lineHeight
      // The whole line floats in from the left while becoming visible.
      const eased = progress * progress * (3 - 2 * progress)
      context.globalAlpha = eased
      const drift = (1 - eased) * Math.min(24, fontSize * 0.75)
      context.drawImage(tile.image, originX - drift, y, tile.width, tile.height)
    }
    const authorStart = 300 + (rowCount - 1) * stagger + lineFadeDuration * 0.62
    if (options.reducedMotion || elapsed >= authorStart) {
      const progress = options.reducedMotion
        ? 1
        : Math.min(1, (elapsed - authorStart) / lineFadeDuration)
      const eased = progress * progress * (3 - 2 * progress)
      context.globalAlpha = eased
      const drift = (1 - eased) * Math.min(24, fontSize * 0.75)
      const tile = author()
      context.drawImage(
        tile.image,
        originX + authorX - drift,
        originY + authorY,
        tile.width * authorScale,
        tile.height * authorScale
      )
    }
    context.globalAlpha = 1
    return elapsed >= duration
  }

  return { resize, draw, duration }
}
