<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { exportBox } from '../core/exports'
import { rowLabel } from '../domain/pattern'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const notes = ref<Record<string, string>>({})
const error = ref('')

const boxes = computed(() => [...app.state.boxes].sort((a, b) => a.row - b.row))
const rows = computed(() => Math.max(...app.state.cells.map(cell => cell.row)))
const waitingRows = computed(() =>
  Array.from({ length: rows.value }, (_, index) => index + 1).filter(
    row => !app.state.boxes.some(box => box.row === row),
  ),
)

function sign(id: string, row: number) {
  error.value = workspace.sign(id, notes.value[id] ?? '')
}
function exportOne(id: string) {
  const box = app.state.boxes.find(item => item.id === id)
  if (box) exportBox(box, app.state)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" :hint="meta.handoff + '：整排完工自动装盒，复核员签发后导出交接凭证。'" />

    <p v-if="error" class="feedback" role="alert">{{ error }}</p>

    <section v-if="!boxes.length" class="panel empty">
      还没有整排完工。待定红白格未决、或返工贴未全部完工的排不会装盒。
    </section>

    <div class="ledger">
      <article v-for="box in boxes" :key="box.id" class="box-card" :class="{ signed: box.signedAt }">
        <div class="ticket-head">
          <div>
            <strong>{{ rowLabel(box.row) }}装盒</strong>
            <p class="muted" style="margin:4px 0 0">
              {{ box.cellCount }} 格 · 关联 {{ box.ticketIds.length }} 张贴 · 装盒于 {{ rowTime(box.at) }}
            </p>
          </div>
          <StatusPill :tone="box.signedAt ? 'good' : 'warn'">{{ box.signedAt ? '已签发' : '待签发' }}</StatusPill>
        </div>

        <div v-if="box.signedAt">
          <p class="muted" style="margin-bottom:4px">交接说明（{{ rowTime(box.signedAt) }}）</p>
          <div class="signed-note">{{ box.signNote }}</div>
        </div>
        <form v-else class="actions" @submit.prevent="sign(box.id, box.row)">
          <input
            v-model="notes[box.id]"
            style="flex:1;min-width:220px"
            placeholder="填写装盒交接说明，例如：珠色与底图复核一致。"
          />
          <AppButton primary type="submit" :disabled="app.state.role !== 'reviewer'">{{ meta.handoff }}</AppButton>
        </form>

        <div class="actions">
          <AppButton secondary :disabled="app.state.role === 'reader'" @click="exportOne(box.id)">导出 JSON 交接凭证</AppButton>
        </div>
      </article>
    </div>

    <section class="panel" style="margin-top:20px">
      <h2>尚未装盒的排</h2>
      <p v-if="!waitingRows.length">所有排均已装盒。</p>
      <ul v-else class="inline-list">
        <li v-for="row in waitingRows" :key="row">
          {{ rowLabel(row) }}：
          <template v-if="app.state.conflicts.some(c => app.state.cells.find(cell => cell.id === c.cellId)?.row === row && !c.resolvedBy)">
            存在未定版红白冲突，蓝珠即便完工也不计整排完工。
          </template>
          <template v-else>等待关联返工贴全部完工。</template>
        </li>
      </ul>
    </section>
  </main>
</template>
