<script setup lang="ts">
import { computed } from 'vue'
import { meta, rowTime } from '../core/workspace'
import { buildPreview } from '../domain/merge'
import { useWorkspace, workspace } from '../store'
import BeadGrid from '../components/BeadGrid.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const preview = computed(() => buildPreview(app.state.cells, app.state.conflicts, app.state.tickets))
const openConflicts = computed(() => app.state.conflicts.filter(item => !item.resolvedBy).length)
const inProgress = computed(() => app.state.tickets.filter(item => item.status === 'inProgress').length)
const done = computed(() => app.state.tickets.filter(item => item.status === 'done').length)
const rows = computed(() => Math.max(...app.state.cells.map(cell => cell.row)))
const audit = computed(() => app.state.audit.slice(0, 6))
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[0]" :hint="meta.intro">
      <AppButton secondary @click="workspace.reset()">重置演示</AppButton>
    </SectionHead>

    <div class="stat-grid">
      <div class="stat-card"><b>{{ app.state.tickets.length }}</b><span>已派返工贴</span></div>
      <div class="stat-card"><b>{{ inProgress }}</b><span>在制（已停机点珠）</span></div>
      <div class="stat-card"><b>{{ openConflicts }}</b><span>未决红白冲突</span></div>
      <div class="stat-card"><b>{{ app.state.boxes.length }}/{{ rows }}</b><span>已装盒排数</span></div>
    </div>

    <div class="overview-grid">
      <section class="panel">
        <h2>底图与当前进度</h2>
        <p>每格标签表示当前流程阶段；虚线描边为红白待定，完工贴的改动会落到实际珠色上。</p>
        <BeadGrid :preview="preview" show-final />
        <p class="muted" style="margin-top:12px">已完工贴 {{ done }} 张；整排无待定且关联贴全完工时自动装盒。</p>
      </section>

      <div class="ledger">
        <section class="panel">
          <h2>今日流程</h2>
          <ol class="inline-list">
            <li v-for="step in meta.playbook" :key="step">{{ step }}</li>
          </ol>
          <div class="actions action-row">
            <RouterLink class="app-link" to="/merge">去{{ meta.modules[1] }} →</RouterLink>
            <RouterLink class="app-link" to="/tickets">{{ meta.modules[2] }}</RouterLink>
          </div>
        </section>

        <section class="panel">
          <h2>操作流水</h2>
          <ul v-if="audit.length" class="audit-list" style="padding-left:0;list-style:none">
            <li v-for="entry in audit" :key="entry.id">
              <time>{{ rowTime(entry.at) }}</time>{{ entry.event }}
            </li>
          </ul>
          <p v-else class="empty">还没有操作，先去合并离线改样。</p>
        </section>
      </div>
    </div>
  </main>
</template>
