<script setup lang="ts">
import { ref, nextTick } from 'vue'
import Chart from 'chart.js/auto'
import _ from 'lodash'
import TagList from './TagList.vue'

const emit = defineEmits(['search'])

const dialogVisibleGraph = ref(false)
const tagListRef = ref<InstanceType<typeof TagList> | null>(null)
const tagListTitle = ref('')

// 点击图表触发搜索
const handleSearch = (query: string) => {
  emit('search', query)
  dialogVisibleGraph.value = false
}

// 打开图表并渲染
const displayTagGraph = async () => {
  dialogVisibleGraph.value = true
  await nextTick() // 必须等待 DOM 里的 canvas 出现

  if (!tagListRef.value) return

  // 1. 获取清洗后的数据
  const stats = tagListRef.value.getGalleryStats()

  // -------------------------
  // 图表 A: 作者 Top 20
  // -------------------------
  const artists = _(stats.map(s => s.artists)).flatten().countBy().toPairs()
      .sortBy(p => -p[1]).slice(0, 20).value()

  new Chart(
      document.getElementById('graph-artist') as HTMLCanvasElement,
      {
        type: 'bar',
        data: {
          labels: artists.map(p => p[0]),
          datasets: [{
            label: 'Top Artists',
            data: artists.map(p => p[1]),
            backgroundColor: 'rgba(255, 205, 86, 0.5)',
            borderColor: 'rgb(255, 205, 86)',
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (e, els) => {
            if (els.length > 0) handleSearch(`artist:${artists[els[0].index][0]}`)
          },
          plugins: {
            legend: {
              onClick: () => {
                tagListTitle.value = 'Artists'
                tagListRef.value?.showArtistTags()
              }
            }
          }
        }
      }
  )

  // -------------------------
  // 图表 B: 发布时间分布
  // -------------------------
  const mtime = _(stats.map(s => s.mtime)).countBy().toPairs().sortBy(p => p[0]).value()

  new Chart(
      document.getElementById('graph-mtime') as HTMLCanvasElement,
      {
        type: 'line',
        data: {
          labels: mtime.map(p => p[0]),
          datasets: [{
            label: '发布热度 (月)',
            data: mtime.map(p => p[1]),
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            borderColor: 'rgb(75, 192, 192)',
            borderWidth: 2,
            fill: true
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false
        }
      }
  )

  // -------------------------
  // 图表 C: 热门标签 (男/女)
  // -------------------------
  const maleTags = _(stats.map(s => s.male)).flatten().countBy().toPairs().map(p => [...p, 'male']).value()
  const femaleTags = _(stats.map(s => s.female)).flatten().countBy().toPairs().map(p => [...p, 'female']).value()

  // 合并并取 Top 30
  const topTags = _.sortBy([...maleTags, ...femaleTags], p => -p[1]).slice(0, 30)

  new Chart(
      document.getElementById('graph-tag-count') as HTMLCanvasElement,
      {
        type: 'bar',
        data: {
          labels: topTags.map(p => p[0]),
          datasets: [{
            label: 'Top Tags',
            data: topTags.map(p => p[1]),
            // 根据性别给颜色: 蓝色=男, 粉色=女
            backgroundColor: topTags.map(p => p[2] === 'male' ? 'rgba(54, 162, 235, 0.5)' : 'rgba(255, 99, 132, 0.5)'),
            borderColor: topTags.map(p => p[2] === 'male' ? 'rgb(54, 162, 235)' : 'rgb(255, 99, 132)'),
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (e, els) => {
            if (els.length > 0) {
              const tag = topTags[els[0].index]
              handleSearch(`${tag[2]}:${tag[0]}`)
            }
          },
          plugins: {
            legend: {
              onClick: () => {
                tagListTitle.value = 'Tags'
                tagListRef.value?.showMixedTags()
              }
            }
          }
        }
      }
  )
}

defineExpose({ displayTagGraph })
</script>

<template>
  <el-dialog v-model="dialogVisibleGraph" fullscreen destroy-on-close append-to-body>
    <template #header>
      <div class="graph-header">数据分析 (基于已加载的 {{tagListRef?.getGalleryStats().length}} 本画廊)</div>
    </template>

    <div class="graph-container">
      <el-row :gutter="20">
        <el-col :span="12" class="graph-frame">
          <canvas id="graph-artist"></canvas>
        </el-col>
        <el-col :span="12" class="graph-frame">
          <canvas id="graph-mtime"></canvas>
        </el-col>
        <el-col :span="24" class="graph-frame large">
          <canvas id="graph-tag-count"></canvas>
        </el-col>
      </el-row>
    </div>

    <TagList
        ref="tagListRef"
        :title="tagListTitle"
        @search="handleSearch"
    />
  </el-dialog>
</template>

<style scoped>
.graph-header {
  font-size: 18px;
  font-weight: bold;
}
.graph-container {
  padding: 20px;
  background-color: var(--el-bg-color);
}
.graph-frame {
  height: 40vh;
  margin-bottom: 20px;
  background: var(--el-bg-color-overlay);
  border-radius: 8px;
  padding: 10px;
}
.graph-frame.large {
  height: 45vh;
}
</style>