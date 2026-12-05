import config from '../../brief.json'

export const meta = config
export const routes = ['/', '/merge', '/tickets', '/handoff'] as const
export const roles = [
  { value: 'operator', label: '摆珠师傅' },
  { value: 'reviewer', label: '复核员' },
  { value: 'reader', label: '访客' },
] as const

export const workers = ['阿珍', '阿强', '阿敏', '阿涛', '阿玲']

export function rowTime(value: string) {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

export function applyTheme() {
  const { hue, surface, ink, chroma } = meta.palette
  const root = document.documentElement
  for (const [key, value] of Object.entries({ hue, surface, ink, chroma })) {
    root.style.setProperty('--' + key, String(value))
  }
  root.dataset.layout = meta.layout
  root.dataset.dark = String(surface < .5)
  root.dataset.industry = String(meta.port % 4)
  document.title = meta.title
}
