<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta, rowTime, workers } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { changeText, familyMeta, rowLabel } from '../domain/pattern'
import { rowComplete } from '../domain/merge'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const worker = ref(workers[0])
const error = ref('')

const statusMeta: Record<string, { label: string; tone: 'good' | 'warn' | 'neutral' }> = {
  queued: { label: '待领', tone: 'warn' },
  inProgress: { label: '在制', tone: 'neutral' },
  done: { label: '完工', tone: 'good' },
}

const tickets = computed(() => [...app.state.tickets].sort((a, b) => a.code.localeCompare(b.code)))

const rowProgress = computed(() => {
  const rows = Math.max(...app.state.cells.map(cell => cell.row), 1)
  return Array.from({ length: rows }, (_, index) => {
    const row = index + 1
    const openConflict = app.state.conflicts.some(conflict => {
      const cell = app.state.cells.find(item => item.id === conflict.cellId)
      return cell?.row === row && !conflict.resolvedBy
    })
    const rowTickets = app.state.tickets.filter(ticket => ticket.row === row)
    const done = rowTickets.every(ticket => ticket.status === 'done') && rowTickets.length > 0
    const boxed = app.state.boxes.some(box => box.row === row)
    return {
      row,
      openConflict,
      done: rowComplete(row, app.state.cells, app.state.conflicts, app.state.tickets, app.state.merged),
      boxed,
      note: boxed
        ? '已自动装盒'
        : openConflict
          ? '红白待定，整排不计完工'
          : rowTickets.length === 0
            ? '无返工贴'
            : done
              ? '贴已完工，等待装盒'
              : `${rowTickets.filter(ticket => ticket.status === 'done').length}/${rowTickets.length} 贴完工`,
    }
  })
})

function cellLabel(cellId: string) {
  return app.state.cells.find(cell => cell.id === cellId)?.name ?? cellId
}
function changeOf(changeId: string) {
  return app.state.changes.find(change => change.id === changeId)
}
function detailOf(changeId: string) {
  const change = changeOf(changeId)
  return change ? changeText(change, app.state.cells) : ''
}
function claim(id: string) {
  error.value = workspace.claim(id, worker.value)
}
function complete(id: string) {
  error.value = workspace.complete(id, worker.value)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="每领一张都要停机点珠。同一师傅重试领贴只恢复原贴，不重复派活。" />

    <section class="panel">
      <h2>当班摆珠师傅</h2>
      <div class="worker-bar" role="group" aria-label="选择师傅">
        <button v-for="name in workers" :key="name" type="button" :class="{ active: worker === name }" @click="worker = name">
          {{ name }}
        </button>
      </div>
      <p class="muted">当前以 <strong>{{ worker }}</strong> 的身份领贴与报完工；中断后再次点击领贴即恢复原贴。</p>
    </section>

    <p v-if="error" class="feedback" role="alert">{{ error }}</p>

    <div class="overview-grid" style="margin-top:18px">
      <div style="display:grid;gap:16px">
        <section v-if="!tickets.length" class="panel empty">
          还没有返工贴。先到「{{ meta.modules[1] }}」合并离线改样。
        </section>
        <article v-for="ticket in tickets" :key="ticket.id" class="ticket-card">
          <div class="ticket-head">
            <div>
              <span class="ticket-code">{{ ticket.code }}</span>
              <strong style="margin-left:8px">{{ ticket.title }}</strong>
              <p class="muted" style="margin:5px 0 0">
                {{ familyMeta[ticket.family].label }} · {{ rowLabel(ticket.row) }} ·
                涉及 {{ ticket.cellIds.map(cellLabel).join('、') }}
              </p>
            </div>
            <StatusPill :tone="statusMeta[ticket.status].tone">{{ statusMeta[ticket.status].label }}</StatusPill>
          </div>
          <ul class="inline-list">
            <li v-for="changeId in ticket.changeIds" :key="changeId">
              {{ changeOf(changeId)?.note ?? changeId }}
              <span class="muted">（{{ detailOf(changeId) }}）</span>
            </li>
          </ul>
          <p v-if="ticket.claimedBy" class="muted">
            领贴：{{ ticket.claimedBy }} · {{ ticket.claimedAt ? rowTime(ticket.claimedAt) : '' }}
            <template v-if="ticket.completedAt"> · 完工 {{ rowTime(ticket.completedAt) }}</template>
          </p>
          <div class="actions">
            <AppButton
              primary
              :disabled="app.state.role !== 'operator' || ticket.status === 'done'"
              @click="claim(ticket.id)"
            >
              {{ ticket.claimedBy === worker ? '恢复我的在制贴' : ticket.claimedBy ? '已被领走' : '领贴（停机点珠）' }}
            </AppButton>
            <AppButton
              secondary
              :disabled="app.state.role !== 'operator' || ticket.status !== 'inProgress' || ticket.claimedBy !== worker"
              @click="complete(ticket.id)"
            >
              报完工
            </AppButton>
            <StatusPill v-if="ticket.batch" tone="neutral">同排攒贴·少停一次机</StatusPill>
            <StatusPill v-if="ticket.draft" tone="good">定{{ ticket.draft === 'jia' ? '甲' : '乙' }}稿后派</StatusPill>
          </div>
        </article>
      </div>

      <aside class="panel">
        <h2>整排完工进度</h2>
        <p>只有不存在待定红白格、且关联返工贴全部完工时，整排才算完工并自动装盒。</p>
        <div style="display:grid;gap:12px">
          <div v-for="item in rowProgress" :key="item.row" class="change-card">
            <div class="head">
              <strong>{{ rowLabel(item.row) }}</strong>
              <StatusPill :tone="item.boxed ? 'good' : item.openConflict ? 'warn' : 'neutral'">
                {{ item.boxed ? '已装盒' : item.openConflict ? '被红白阻塞' : item.done ? '可装盒' : '施工中' }}
              </StatusPill>
            </div>
            <p>{{ item.note }}</p>
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>
