import settings from '../../data/about-puzzle.json'
import type { PieceConfig } from './puzzle'

export function initEditor() {
  const panel = document.querySelector<HTMLElement>('.puzzle-editor')!
  if (!panel) return
  panel.hidden = false
  document.body.dataset.editing = ''
  const picture = panel.querySelector<HTMLInputElement>('[data-picture]')!
  const lit = panel.querySelector<HTMLInputElement>('[data-lit-toggle]')!
  const label = panel.querySelector<HTMLInputElement>('[data-label]')!
  const status = panel.querySelector<HTMLElement>('[data-status]')!
  const selected = panel.querySelector<HTMLElement>('[data-selected]')!
  const save = panel.querySelector<HTMLButtonElement>('[data-save]')!
  const remove = panel.querySelector<HTMLButtonElement>('[data-remove]')!
  let id = '',
    busy = false
  const config = settings as Record<string, PieceConfig>
  document.querySelectorAll<SVGElement>('[data-piece]').forEach((piece) => {
    const hit = piece.querySelector<SVGElement>('.piece-hit')!
    hit.setAttribute('tabindex', '0')
    hit.setAttribute('role', 'button')
    const select = () => {
      if (busy) return
      document.querySelector('.is-selected')?.classList.remove('is-selected')
      piece.classList.add('is-selected')
      id = piece.dataset.piece!
      selected.textContent = id
      picture.value = ''
      lit.checked = config[id]?.lit !== false
      label.value = config[id]?.label ?? ''
      panel
        .querySelectorAll<HTMLInputElement | HTMLButtonElement>('input,button')
        .forEach((input) => (input.disabled = false))
    }
    hit.addEventListener('click', select)
    hit.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        select()
      }
    })
  })
  const persist = async (removeImage = false) => {
    if (!id || busy) return
    busy = true
    save.disabled = remove.disabled = true
    try {
      const file = picture.files?.[0]
      if (file && file.size > 5 * 1024 * 1024) throw new Error('图片请小于 5 MB。')
      const image =
        file && !removeImage
          ? await new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(String(reader.result))
              reader.onerror = reject
              reader.readAsDataURL(file)
            })
          : undefined
      status.textContent = '正在保存到仓库…'
      const response = await fetch('/__about-puzzle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, lit: lit.checked, label: label.value, image, removeImage })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '保存失败')
      status.textContent = '已保存。页面会更新；提交并推送后，线上才会更新。'
      // Vite reloads the imported JSON and the new photo together.
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : '保存失败，请重试。'
    } finally {
      busy = false
      save.disabled = remove.disabled = false
    }
  }
  save.addEventListener('click', () => persist())
  remove.addEventListener('click', () => persist(true))
}
