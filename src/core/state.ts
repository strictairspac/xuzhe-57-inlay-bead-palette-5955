import { seedCells, seedChanges } from '../domain/pattern'
import { readState, writeState, clearState } from './storage'
import {
  autoBox,
  mergeBranches as runMerge,
  resolveConflict as runResolve,
} from '../domain/merge'
import type { AuditEntry, Author, Box, Role, State, Ticket } from './types'

export const workers = ['阿珍', '阿强', '阿敏', '阿涛', '阿玲']

function fresh(): State {
  return {
    cells: structuredClone(seedCells),
    changes: structuredClone(seedChanges),
    conflicts: [],
    tickets: [],
    boxes: [],
    audit: [],
    merged: false,
    role: 'operator',
  }
}

function log(state: State, event: string): AuditEntry[] {
  return [{ id: crypto.randomUUID(), at: new Date().toISOString(), event }, ...state.audit]
}

export function createWorkspace() {
  let current: State = readState() ?? fresh()
  const observers = new Set<() => void>()

  function commit(next: State) {
    // 任意状态变动后，把新满足完工条件的排自动装盒。
    const before = new Set(next.boxes.map(box => box.row))
    const boxed = autoBox(next.cells, next.conflicts, next.tickets, next.boxes, next.merged)
    const addedRows = boxed.filter(box => !before.has(box.row)).map(box => box.row)
    const withAudit = addedRows.reduce(
      (state, row) => ({ ...state, audit: log(state, `第${row}排整排完工，封盒师傅自动装盒。`) }),
      { ...next, boxes: boxed },
    )
    const error = writeState(withAudit)
    if (!error) {
      current = withAudit
      for (const refresh of observers) refresh()
    }
    return error
  }

  function mutate(event: string, patch: Partial<State>): string {
    return commit({ ...current, ...patch, audit: log(current, event) })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },

    merge(): string {
      if (current.role === 'reader') return '访客仅可查看流程。'
      if (current.merged) return '离线改样已经合并，无需重复合并。'
      const result = runMerge(current.changes, current.cells)
      return commit({
        ...current,
        merged: true,
        conflicts: result.conflicts,
        tickets: result.tickets,
        audit: log(current, result.audit),
      })
    },

    resolve(cellId: string, author: Author): string {
      if (current.role !== 'reviewer') return '请切换到复核员后定版冲突。'
      const conflict = current.conflicts.find(item => item.cellId === cellId)
      if (!conflict) return '找不到这条冲突。'
      if (conflict.resolvedBy) return '该冲突已经定版。'
      const { conflict: updated, ticket } = runResolve(conflict, author, current.changes, current.cells, current.tickets)
      const conflicts = current.conflicts.map(item => (item.cellId === cellId ? updated : item))
      const event = `红白冲突定版：${cellId} 采用${author === 'jia' ? '甲' : '乙'}稿，派出贴 ${ticket.code}。`
      return commit({
        ...current,
        conflicts,
        tickets: [...current.tickets, ticket],
        audit: log(current, event),
      })
    },

    claim(ticketId: string, worker: string): string {
      if (current.role !== 'operator') return '请切换到摆珠师傅身份后领贴。'
      if (!worker.trim()) return '请先选择领贴师傅。'
      const ticket = current.tickets.find(item => item.id === ticketId)
      if (!ticket) return '返工贴不存在。'
      if (ticket.status === 'done') return '这张贴已经完工。'
      // 幂等领贴：同一师傅重试只恢复原贴，不重复派活；他人在制则拒绝。
      if (ticket.claimedBy) {
        if (ticket.claimedBy === worker) {
          return mutate(`${worker} 重新领贴：恢复在制贴 ${ticket.code}，不重复派活。`, {})
        }
        return `贴 ${ticket.code} 已由 ${ticket.claimedBy} 领走，请等其完工。`
      }
      const tickets = current.tickets.map(item =>
        item.id === ticketId
          ? { ...item, status: 'inProgress' as Ticket['status'], claimedBy: worker, claimedAt: new Date().toISOString() }
          : item,
      )
      return mutate(`${worker} 领走贴 ${ticket.code}，停机点珠开工。`, { tickets })
    },

    complete(ticketId: string, worker: string): string {
      if (current.role !== 'operator') return '请切换到摆珠师傅身份后报完工。'
      const ticket = current.tickets.find(item => item.id === ticketId)
      if (!ticket) return '返工贴不存在。'
      if (ticket.status === 'done') return '这张贴已经完工。'
      if (ticket.claimedBy !== worker) return `该贴由 ${ticket.claimedBy ?? '他人'} 在制，不能代报完工。`
      const tickets = current.tickets.map(item =>
        item.id === ticketId ? { ...item, status: 'done' as Ticket['status'], completedAt: new Date().toISOString() } : item,
      )
      return mutate(`${worker} 完成贴 ${ticket.code}。`, { tickets })
    },

    sign(boxId: string, note: string): string {
      if (current.role !== 'reviewer') return '请切换到复核员后签发装盒单。'
      if (!note.trim()) return '请填写交接说明。'
      const box = current.boxes.find(item => item.id === boxId)
      if (!box) return '装盒记录不存在。'
      if (box.signedAt) return '该装盒单已签发。'
      const boxes = current.boxes.map((item): Box =>
        item.id === boxId ? { ...item, signedAt: new Date().toISOString(), signNote: note.trim() } : item,
      )
      return mutate(`复核员签发第${box.row}排装盒单。`, { boxes })
    },

    reset(): string {
      if (current.role === 'reader') return '访客仅可查看流程。'
      clearState()
      const next = fresh()
      next.role = current.role
      current = next
      for (const refresh of observers) refresh()
      return ''
    },
  }
}

export const workspace = createWorkspace()
