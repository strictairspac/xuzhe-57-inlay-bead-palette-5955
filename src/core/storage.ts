import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':beads:v2'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.cells) || !Array.isArray(data.changes)) return
    if (!Array.isArray(data.tickets) || !Array.isArray(data.boxes) || !Array.isArray(data.conflicts)) return
    if (!Array.isArray(data.audit) || !['operator', 'reviewer', 'reader'].includes(data.role)) return
    return data as State
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出装盒交接凭证。'
  }
}

export function clearState() {
  localStorage.removeItem(key)
}
