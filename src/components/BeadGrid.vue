<script setup lang="ts">
import { computed } from 'vue'
import type { CellMark, Preview } from '../core/types'
import { effectiveColor } from '../domain/merge'
import { colorMeta } from '../domain/pattern'
import { useWorkspace } from '../store'

const props = defineProps<{ preview: Preview; showFinal?: boolean }>()
const app = useWorkspace()

const stageMeta: Record<string, { label: string; tone: 'good' | 'warn' | 'neutral' }> = {
  base: { label: '底图', tone: 'neutral' },
  ready: { label: '已派贴', tone: 'neutral' },
  pending: { label: '待定', tone: 'warn' },
  inProgress: { label: '在制', tone: 'neutral' },
  done: { label: '完工', tone: 'good' },
}

const grid = computed<CellMark[][]>(() => {
  const rows: CellMark[][] = []
  for (let row = 1; row <= props.preview.rows; row += 1) {
    rows.push(props.preview.marks.filter(mark => mark.cell.row === row).sort((a, b) => a.cell.col - b.cell.col))
  }
  return rows
})

function color(mark: CellMark) {
  const finalColor = effectiveColor(mark.cell, app.state.tickets, app.state.changes)
  const shown = props.showFinal ? finalColor : mark.cell.color
  return colorMeta[shown]
}
</script>

<template>
  <div class="bead-board" role="img" :aria-label="'珠格底图，共' + preview.rows + '排'">
    <div v-for="(row, rIndex) in grid" :key="rIndex" class="bead-row">
      <span class="row-tag">第{{ rIndex + 1 }}排</span>
      <div
        v-for="mark in row"
        :key="mark.cell.id"
        class="bead-cell"
        :class="[mark.stage, { empty: color(mark).hex === 'transparent', conflicted: mark.conflicted }]"
      >
        <span class="bead" :style="{ background: color(mark).hex }" :title="color(mark).label" />
        <span class="bead-id">{{ mark.cell.id }}</span>
        <StatusPill :tone="stageMeta[mark.stage].tone">{{ stageMeta[mark.stage].label }}</StatusPill>
      </div>
    </div>
  </div>
</template>
