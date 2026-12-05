// 摆珠工房：返工贴派工与整排装盒的领域类型

export type Tone = 'good' | 'warn' | 'neutral'

/** 珠色。empty 表示底图空位。 */
export type BeadColor = 'red' | 'white' | 'blue' | 'gold' | 'empty'

/** 离线改样的两位师傅。 */
export type Author = 'jia' | 'yi'

/** 改样族系：红白系（含撤白珠）需要整稿定版；蓝系无冲突可先行派工。 */
export type ChangeFamily = 'redWhite' | 'blue'

/** 改样动作。 */
export type ChangeKind = 'recolor' | 'remove' | 'move'

/** 底图珠格。 */
export type Cell = {
  id: string
  name: string
  row: number
  col: number
  color: BeadColor
}

/** 离线改样（一条分支上对某一格的改动）。 */
export type Change = {
  id: string
  author: Author
  cellId: string
  kind: ChangeKind
  /** recolor 时的目标珠色；move 时为空位目标格 id。 */
  target?: BeadColor | string
  note: string
}

/** 同格被两位师傅同时改动时产生的冲突。 */
export type Conflict = {
  cellId: string
  changeIds: string[]
  family: ChangeFamily
  resolvedBy?: Author
  resolvedAt?: string
}

export type TicketStatus = 'queued' | 'inProgress' | 'done'

/** 返工贴。一张贴可含多格改动（同排同系攒成一张，少停一次机）。 */
export type Ticket = {
  id: string
  code: string
  title: string
  family: ChangeFamily
  row: number
  changeIds: string[]
  cellIds: string[]
  status: TicketStatus
  /** 领贴师傅；幂等领贴的依据。 */
  claimedBy?: string
  claimedAt?: string
  completedAt?: string
  /** 红白系贴在定版后派工时记录所选稿。 */
  draft?: Author
  batch: boolean
  note: string
}

/** 整排装盒记录。 */
export type Box = {
  id: string
  row: number
  cellCount: number
  ticketIds: string[]
  at: string
  signedAt?: string
  signNote?: string
}

export type Role = 'operator' | 'reviewer' | 'reader'

/** 一条审计流水，用来演示领贴的幂等与中断恢复。 */
export type AuditEntry = {
  id: string
  at: string
  event: string
}

export type State = {
  cells: Cell[]
  changes: Change[]
  conflicts: Conflict[]
  tickets: Ticket[]
  boxes: Box[]
  audit: AuditEntry[]
  merged: boolean
  role: Role
}

/** 珠格在当前流程中的派生状态，用于底图渲染。 */
export type CellStage = 'base' | 'ready' | 'pending' | 'inProgress' | 'done'

export type CellMark = {
  cell: Cell
  stage: CellStage
  family?: ChangeFamily
  conflicted: boolean
  ticketId?: string
}

export type Preview = {
  marks: CellMark[]
  rows: number
  cols: number
}
