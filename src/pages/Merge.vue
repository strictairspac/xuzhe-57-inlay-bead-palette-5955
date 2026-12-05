<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { authorMeta, changeText, colorMeta, familyMeta, familyOf } from '../domain/pattern'
import type { Author } from '../core/types'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const error = ref('')

const branches = computed(() => {
  return (['jia', 'yi'] as Author[]).map(author => ({
    author,
    label: authorMeta[author].label,
    changes: app.state.changes.filter(change => change.author === author),
  }))
})

function cellName(id: string) {
  return app.state.cells.find(cell => cell.id === id)?.name ?? id
}
function cellColor(id: string) {
  return colorMeta[app.state.cells.find(cell => cell.id === id)?.color ?? 'empty'].label
}
function optionsFor(cellId: string) {
  return app.state.changes
    .filter(change => change.cellId === cellId || change.target === cellId)
    .map(change => ({ change, text: changeText(change, app.state.cells) }))
}

function merge() {
  error.value = workspace.merge()
}
function resolve(cellId: string, author: Author) {
  error.value = workspace.resolve(cellId, author)
}

const readyTickets = computed(() => app.state.tickets.filter(ticket => !ticket.draft))
const decidedTickets = computed(() => app.state.tickets.filter(ticket => ticket.draft))
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="两人照同一底图离线改样，回来按珠格归集合并；同格双稿即冲突。" />

    <div class="branch-grid">
      <section v-for="branch in branches" :key="branch.author" class="panel">
        <h2>{{ branch.label }}离线稿</h2>
        <div style="display:grid;gap:11px">
          <div v-for="change in branch.changes" :key="change.id" class="change-card">
            <div class="head">
              <strong>{{ cellName(change.cellId) }}</strong>
              <StatusPill tone="neutral">{{ familyMeta[familyOf(change, app.state.cells)].label }}</StatusPill>
            </div>
            <p>{{ changeText(change, app.state.cells) }}</p>
            <p class="muted">{{ change.note }}</p>
          </div>
        </div>
      </section>
    </div>

    <section class="panel" style="margin-top:20px">
      <h2>合并出贴</h2>
      <p>{{ meta.method }}</p>
      <div class="actions">
        <AppButton primary :disabled="app.state.merged || app.state.role === 'reader'" @click="merge">
          {{ app.state.merged ? '已合并' : '合并两份离线改样' }}
        </AppButton>
        <span v-if="!app.state.merged" class="muted">合并后蓝珠改动立即派贴，红白冲突挂起待定。</span>
      </div>
      <p v-if="error" class="feedback" role="alert">{{ error }}</p>

      <template v-if="app.state.merged">
        <h2 style="margin-top:22px">冲突定版（红白系）</h2>
        <p>同一格被两位师傅同时改动。选定一稿后，该排红白系格一起派成一张贴；定版前不计完工。</p>
        <div v-for="conflict in app.state.conflicts" :key="conflict.cellId" class="conflict-card">
          <div class="ticket-head">
            <div>
              <strong>{{ cellName(conflict.cellId) }}（{{ conflict.cellId }}）· 底图为{{ cellColor(conflict.cellId) }}</strong>
              <p style="margin:4px 0 0">
                <template v-if="conflict.resolvedBy">已定版采用{{ authorMeta[conflict.resolvedBy].label }}（{{ conflict.resolvedAt ? rowTime(conflict.resolvedAt) : '' }}）</template>
                <template v-else>等待复核员选定一稿。</template>
              </p>
            </div>
            <StatusPill :tone="conflict.resolvedBy ? 'good' : 'warn'">{{ conflict.resolvedBy ? '已定版' : '待定' }}</StatusPill>
          </div>
          <div v-if="!conflict.resolvedBy" class="conflict-options">
            <AppButton
              v-for="option in optionsFor(conflict.cellId)"
              :key="option.change.id"
              secondary
              :disabled="app.state.role !== 'reviewer'"
              @click="resolve(conflict.cellId, option.change.author)"
            >
              选{{ authorMeta[option.change.author].short }}稿：{{ option.text }}
            </AppButton>
          </div>
        </div>
        <p v-if="!app.state.conflicts.length" class="empty">本次合并没有同格冲突。</p>

        <h2 style="margin-top:22px">已派返工贴</h2>
        <div class="run-list">
          <div v-for="ticket in [...readyTickets, ...decidedTickets]" :key="ticket.id" class="ticket-card">
            <div class="ticket-head">
              <div>
                <span class="ticket-code">{{ ticket.code }}</span>
                <strong style="margin-left:8px">{{ ticket.title }}</strong>
                <p style="margin:4px 0 0" class="muted">{{ ticket.note }}</p>
              </div>
              <div class="ticket-meta">
                <StatusPill :tone="ticket.status === 'done' ? 'good' : ticket.status === 'inProgress' ? 'neutral' : 'warn'">
                  {{ ticket.status === 'queued' ? '待领' : ticket.status === 'inProgress' ? '在制' : '完工' }}
                </StatusPill>
                <StatusPill v-if="ticket.batch" tone="neutral">批处理·少停机</StatusPill>
              </div>
            </div>
          </div>
        </div>
      </template>
    </section>
  </main>
</template>
