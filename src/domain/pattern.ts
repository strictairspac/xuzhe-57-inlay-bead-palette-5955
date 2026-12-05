import type { Author, BeadColor, Cell, Change, ChangeFamily, ChangeKind } from '../core/types'

export const colorMeta: Record<BeadColor, { label: string; hex: string }> = {
  red: { label: '红珠', hex: '#b3463b' },
  white: { label: '白珠', hex: '#efe6d4' },
  blue: { label: '蓝珠', hex: '#3f6f8f' },
  gold: { label: '金珠', hex: '#c8a14e' },
  empty: { label: '空位', hex: 'transparent' },
}

export const authorMeta: Record<Author, { label: string; short: string }> = {
  jia: { label: '甲师傅', short: '甲' },
  yi: { label: '乙师傅', short: '乙' },
}

export const familyMeta: Record<ChangeFamily, { label: string; prefix: string }> = {
  redWhite: { label: '红白系', prefix: 'RW' },
  blue: { label: '蓝系', prefix: 'B' },
}

export const kindMeta: Record<ChangeKind, string> = {
  recolor: '换色',
  remove: '撤珠',
  move: '挪位',
}

const rowNames = ['一', '二', '三']
export function rowLabel(row: number) {
  return (rowNames[row - 1] ?? String(row)) + '排'
}

export function cellName(row: number, col: number) {
  return rowLabel(row) + '第' + col + '格'
}

/** 三排四格底图：第一排末尾留一个空位，供蓝珠挪位。 */
export const seedCells: Cell[] = [
  { id: 'C11', name: cellName(1, 1), row: 1, col: 1, color: 'red' },
  { id: 'C12', name: cellName(1, 2), row: 1, col: 2, color: 'white' },
  { id: 'C13', name: cellName(1, 3), row: 1, col: 3, color: 'blue' },
  { id: 'C14', name: cellName(1, 4), row: 1, col: 4, color: 'empty' },
  { id: 'C21', name: cellName(2, 1), row: 2, col: 1, color: 'white' },
  { id: 'C22', name: cellName(2, 2), row: 2, col: 2, color: 'red' },
  { id: 'C23', name: cellName(2, 3), row: 2, col: 3, color: 'gold' },
  { id: 'C24', name: cellName(2, 4), row: 2, col: 4, color: 'blue' },
  { id: 'C31', name: cellName(3, 1), row: 3, col: 1, color: 'blue' },
  { id: 'C32', name: cellName(3, 2), row: 3, col: 2, color: 'red' },
  { id: 'C33', name: cellName(3, 3), row: 3, col: 3, color: 'white' },
  { id: 'C34', name: cellName(3, 4), row: 3, col: 4, color: 'gold' },
]

/**
 * 离线改样：
 * 甲稿——互换第一排红白两珠（C11 改白、C12 改红）；
 * 乙稿——撤掉第一排白珠（C12 留空），并把同排蓝珠从 C13 挪到空位 C14。
 */
export const seedChanges: Change[] = [
  { id: 'J1', author: 'jia', cellId: 'C11', kind: 'recolor', target: 'white', note: '红白互换：首格红珠改白。' },
  { id: 'J2', author: 'jia', cellId: 'C12', kind: 'recolor', target: 'red', note: '红白互换：次格白珠改红。' },
  { id: 'Y1', author: 'yi', cellId: 'C12', kind: 'remove', note: '撤掉次格白珠，留空。' },
  { id: 'Y2', author: 'yi', cellId: 'C13', kind: 'move', target: 'C14', note: '同排蓝珠挪到末尾空位，少占等料时间。' },
]

/** 改动涉及的全部珠格（挪位同时占源格与目标格）。 */
export function touchedCells(change: Change): string[] {
  return change.kind === 'move' ? [change.cellId, String(change.target)] : [change.cellId]
}

/** 改样族系：动蓝珠归蓝系，红白换色与撤白珠归红白系。 */
export function familyOf(change: Change, cells: Cell[]): ChangeFamily {
  const origin = cells.find(cell => cell.id === change.cellId)
  if (origin?.color === 'blue' || change.target === 'blue') return 'blue'
  return 'redWhite'
}

export function changeText(change: Change, cells: Cell[]): string {
  const origin = cells.find(cell => cell.id === change.cellId)
  if (change.kind === 'recolor') {
    return `${colorMeta[origin?.color ?? 'empty'].label} → ${colorMeta[change.target as BeadColor].label}`
  }
  if (change.kind === 'remove') return `撤去${colorMeta[origin?.color ?? 'empty'].label}，留空`
  const target = cells.find(cell => cell.id === change.target)
  return `${origin?.name ?? change.cellId} → ${target?.name ?? String(change.target)}`
}
