import type {
  Author,
  Box,
  Cell,
  CellMark,
  Change,
  ChangeFamily,
  Conflict,
  Preview,
  Ticket,
} from '../core/types'
import { familyMeta, rowLabel, touchedCells } from './pattern'

export type MergeResult = {
  conflicts: Conflict[]
  tickets: Ticket[]
  audit: string
}

/** 找出同格（含挪位的目标格）被两位师傅同时改动的红白系冲突。 */
export function detectConflicts(changes: Change[], cells: Cell[]): Conflict[] {
  const byCell = new Map<string, Change[]>()
  for (const change of changes) {
    for (const cellId of touchedCells(change)) {
      const list = byCell.get(cellId) ?? []
      list.push(change)
      byCell.set(cellId, list)
    }
  }
  const conflicts: Conflict[] = []
  for (const [cellId, list] of byCell) {
    const authors = new Set(list.map(change => change.author))
    if (authors.size < 2) continue
    const cell = cells.find(item => item.id === cellId)
    const family: ChangeFamily = list.some(change => {
      const origin = cells.find(item => item.id === change.cellId)
      return origin?.color === 'blue' || change.target === 'blue'
    }) ? 'blue' : 'redWhite'
    conflicts.push({ cellId, changeIds: list.map(change => change.id), family })
  }
  // 同格只登记一次，按珠格编号排序便于演示。
  return conflicts.sort((a, b) => a.cellId.localeCompare(b.cellId))
}

let codeSeq = 0
function nextCode(family: ChangeFamily, row: number) {
  codeSeq += 1
  return `${familyMeta[family].prefix}-R${row}-${String(codeSeq).padStart(2, '0')}`
}

/** 用一张贴把同排同系的多格改动攒起来，减少一次停机。 */
function groupTickets(changes: Change[], cells: Cell[], family: ChangeFamily, row: number, draft?: Author): Ticket {
  const ordered = [...changes].sort((a, b) => a.cellId.localeCompare(b.cellId))
  const cellIds = [...new Set(ordered.flatMap(change => touchedCells(change)))]
  const label = familyMeta[family].label
  const title = draft
    ? `${rowLabel(row)}${label}改样·定${draft === 'jia' ? '甲' : '乙'}稿（${ordered.length} 格）`
    : `${rowLabel(row)}${label}改样（${ordered.length} 格）`
  return {
    id: crypto.randomUUID(),
    code: nextCode(family, row),
    title,
    family,
    row,
    changeIds: ordered.map(change => change.id),
    cellIds,
    status: 'queued',
    batch: ordered.length > 1,
    draft,
    note: draft ? '冲突定版后派工，同排红白格一起派。' : '无冲突改动，合并即派；同排同系攒成一张少停一次机。',
  }
}

/**
 * 离线合并：
 * 1. 同格双稿改动登记为冲突；
 * 2. 蓝系无冲突改动立即攒张贴派工；
 * 3. 红白系含冲突则挂起，等待选定一稿后再派。
 */
export function mergeBranches(changes: Change[], cells: Cell[]): MergeResult {
  codeSeq = 0
  const conflicts = detectConflicts(changes, cells)
  const conflictChangeIds = new Set(conflicts.flatMap(conflict => conflict.changeIds))
  const blockedFamiliesByRow = new Map<number, ChangeFamily>()
  for (const conflict of conflicts) {
    const cell = cells.find(item => item.id === conflict.cellId)
    if (cell) blockedFamiliesByRow.set(cell.row, conflict.family)
  }

  const ready: Change[] = []
  for (const change of changes) {
    if (conflictChangeIds.has(change.id)) continue
    const origin = cells.find(cell => cell.id === change.cellId)
    const family: ChangeFamily = origin?.color === 'blue' || change.target === 'blue' ? 'blue' : 'redWhite'
    const blocked = blockedFamiliesByRow.get(origin?.row ?? -1)
    if (blocked === family) continue // 红白待定期间，同系改动一并挂起。
    ready.push(change)
  }

  const byKey = new Map<string, Change[]>()
  for (const change of ready) {
    const origin = cells.find(cell => cell.id === change.cellId)
    const family: ChangeFamily = origin?.color === 'blue' || change.target === 'blue' ? 'blue' : 'redWhite'
    const key = `${family}:${origin?.row ?? 0}`
    const list = byKey.get(key) ?? []
    list.push(change)
    byKey.set(key, list)
  }

  const tickets = [...byKey.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, list]) => {
      const origin = cells.find(cell => cell.id === list[0].cellId)
      const family: ChangeFamily = origin?.color === 'blue' || list[0].target === 'blue' ? 'blue' : 'redWhite'
      return groupTickets(list, cells, family, origin?.row ?? 1)
    })

  return {
    conflicts,
    tickets,
    audit: `合并两份离线改样：登记 ${conflicts.length} 处同格冲突，先行派出 ${tickets.length} 张无冲突返工贴。`,
  }
}

/** 选定一稿：取该排该师傅的全部红白系改动，攒成一张贴派工，另一稿作废。 */
export function resolveConflict(
  conflict: Conflict,
  author: Author,
  changes: Change[],
  cells: Cell[],
  existing: Ticket[],
): { conflict: Conflict; ticket: Ticket } {
  const cell = cells.find(item => item.id === conflict.cellId)
  const row = cell?.row ?? 1
  const chosen = changes.filter(change => {
    const origin = cells.find(item => item.id === change.cellId)
    const family: ChangeFamily = origin?.color === 'blue' || change.target === 'blue' ? 'blue' : 'redWhite'
    return change.author === author && origin?.row === row && family === 'redWhite'
  })
  const ticket = groupTickets(chosen, cells, 'redWhite', row, author)
  return {
    conflict: { ...conflict, resolvedBy: author, resolvedAt: new Date().toISOString() },
    ticket,
  }
}

/** 某排是否已满足完工条件：合并已完成、无未决冲突，且关联返工贴全部完工。 */
export function rowComplete(row: number, cells: Cell[], conflicts: Conflict[], tickets: Ticket[], merged: boolean): boolean {
  const hasCell = cells.some(cell => cell.row === row)
  if (!hasCell || !merged) return false
  const openConflict = conflicts.some(conflict => {
    const cell = cells.find(item => item.id === conflict.cellId)
    return cell?.row === row && !conflict.resolvedBy
  })
  if (openConflict) return false
  const rowTickets = tickets.filter(ticket => ticket.row === row)
  // 无返工贴的排（本排无改动）随合并即完工；有贴的排须全部完工。
  return rowTickets.length === 0 || rowTickets.every(ticket => ticket.status === 'done')
}

/** 把新完工的排自动装盒，已装盒的排不重复装。 */
export function autoBox(cells: Cell[], conflicts: Conflict[], tickets: Ticket[], boxes: Box[], merged: boolean): Box[] {
  const boxedRows = new Set(boxes.map(box => box.row))
  const next = [...boxes]
  for (let row = 1; row <= 3; row += 1) {
    if (boxedRows.has(row) || !rowComplete(row, cells, conflicts, tickets, merged)) continue
    const rowTickets = tickets.filter(ticket => ticket.row === row)
    next.push({
      id: crypto.randomUUID(),
      row,
      cellCount: cells.filter(cell => cell.row === row).length,
      ticketIds: rowTickets.map(ticket => ticket.id),
      at: new Date().toISOString(),
    })
  }
  return next
}

/** 底图渲染：给每一格算出当前流程阶段。 */
export function buildPreview(cells: Cell[], conflicts: Conflict[], tickets: Ticket[]): Preview {
  const conflictCells = new Map(conflicts.map(conflict => [conflict.cellId, conflict]))
  const marks: CellMark[] = cells.map(cell => {
    const conflict = conflictCells.get(cell.id)
    const ticket = tickets.find(item => item.cellIds.includes(cell.id))
    let stage: CellMark['stage'] = 'base'
    if (conflict && !conflict.resolvedBy) stage = 'pending'
    else if (ticket) {
      if (ticket.status === 'done') stage = 'done'
      else if (ticket.status === 'inProgress') stage = 'inProgress'
      else stage = 'ready'
    }
    return {
      cell,
      stage,
      family: conflict?.family ?? ticket?.family,
      conflicted: Boolean(conflict && !conflict.resolvedBy),
      ticketId: ticket?.id,
    }
  })
  return {
    marks,
    rows: Math.max(...cells.map(cell => cell.row)),
    cols: Math.max(...cells.map(cell => cell.col)),
  }
}

/** 应用已完工贴的改动，算出某格当前的实际珠色（用于装盒后的底图）。 */
export function effectiveColor(cell: Cell, tickets: Ticket[], changes: Change[]): Cell['color'] {
  const done = tickets.filter(ticket => ticket.status === 'done')
  let color = cell.color
  for (const ticket of done) {
    for (const changeId of ticket.changeIds) {
      const change = changes.find(item => item.id === changeId)
      if (!change) continue
      if (change.kind === 'move' && change.cellId === cell.id) color = 'empty'
      else if (change.kind === 'move' && change.target === cell.id) color = 'blue'
      else if (change.cellId === cell.id) {
        color = change.kind === 'remove' ? 'empty' : (change.target as Cell['color'])
      }
    }
  }
  return color
}
