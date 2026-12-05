import type { Box, State } from './types'
import { meta } from './workspace'
import { effectiveColor } from '../domain/merge'

/** 导出某一排装盒交接凭证：包含装盒单、关联返工贴与装盒后的实际珠色。 */
export function exportBox(box: Box, state: State) {
  const tickets = state.tickets.filter(ticket => box.ticketIds.includes(ticket.id))
  const cells = state.cells
    .filter(cell => cell.row === box.row)
    .map(cell => ({
      id: cell.id,
      name: cell.name,
      baseColor: cell.color,
      finalColor: effectiveColor(cell, tickets, state.changes),
    }))
  const payload = {
    workspace: meta.title,
    box: {
      row: box.row,
      cellCount: box.cellCount,
      boxedAt: box.at,
      signedAt: box.signedAt ?? null,
      signNote: box.signNote ?? null,
    },
    tickets: tickets.map(ticket => ({
      code: ticket.code,
      title: ticket.title,
      status: ticket.status,
      claimedBy: ticket.claimedBy ?? null,
      changeIds: ticket.changeIds,
    })),
    cells,
  }
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: `${meta.slug}-row${box.row}-box.json`,
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
