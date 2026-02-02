<script setup lang="ts">
import { ref, nextTick } from 'vue'
import _ from 'lodash'
import { useGalleryStore } from '../store/galleryStore'
import { storeToRefs } from 'pinia'

// Props & Emits
defineProps<{
  title?: string
}>()
const emit = defineEmits(['search'])

// Store
const store = useGalleryStore()
const { galleryList } = storeToRefs(store)

// State
const dialogVisible = ref(false)
const items = ref<any[]>([])
const loading = ref(false)
const groupedItems = ref<Record<string, any[]>>({})
const currentMode = ref('') // 'artist' | 'mixed'

// =========================
// 1. 数据解析核心 (Adapter)
// =========================
// 将扁平的 ["artist:a", "female:b"] 解析为统计对象
const getGalleryStats = () => {
  // 提取所有已加载画廊的元数据
  return galleryList.value.map(gallery => {
    const artists: string[] = []
    const male: string[] = []
    const female: string[] = []

    // 解析标签字符串
    if (gallery.tags) {
      gallery.tags.forEach(tagStr => {
        const parts = tagStr.split(':')
        if (parts.length > 1) {
          const ns = parts[0]
          const val = parts.slice(1).join(':')
          if (ns === 'artist') artists.push(val)
          if (ns === 'male') male.push(val)
          if (ns === 'female') female.push(val)
        }
      })
    }

    return {
      artists,
      male,
      female,
      // 转换时间戳 (秒 -> 年-月)
      mtime: gallery.posted
          ? new Date(gallery.posted * 1000).toISOString().slice(0, 7) // YYYY-MM
          : 'Unknown'
    }
  })
}

// =========================
// 2. 统计逻辑
// =========================
const collectAllTags = () => {
  const stats = getGalleryStats()

  // 统计作者
  const allArtists = _(stats.map(s => s.artists))
      .flatten()
      .countBy()
      .toPairs()
      .map(p => ({ name: p[0], count: p[1], type: 'artist' }))
      .sortBy(p => p.name)
      .value()

  // 统计男性标签
  const allMaleTags = _(stats.map(s => s.male))
      .flatten()
      .countBy()
      .toPairs()
      .map(p => ({ name: p[0], count: p[1], type: 'male' }))
      .value()

  // 统计女性标签
  const allFemaleTags = _(stats.map(s => s.female))
      .flatten()
      .countBy()
      .toPairs()
      .map(p => ({ name: p[0], count: p[1], type: 'female' }))
      .value()

  const allTags = [...allMaleTags, ...allFemaleTags].sort((a, b) => a.name.localeCompare(b.name))

  return { allArtists, allTags, stats }
}

// =========================
// 3. 列表展示逻辑
// =========================
const groupItemsByFirstLetter = (itemList: any[]) => {
  const grouped: Record<string, any[]> = {}
  itemList.forEach(item => {
    const firstLetter = item.name.charAt(0).toUpperCase()
    const group = /[A-Z]/.test(firstLetter) ? firstLetter : '#'
    if (!grouped[group]) grouped[group] = []
    grouped[group].push(item)
  })
  // 键名排序
  return Object.keys(grouped).sort().reduce((acc, key) => {
    const group = grouped[key]
    if (group) acc[key] = group
    return acc
  }, {} as Record<string, any[]>)
}

const processTagsAsync = async (mode: 'artist' | 'mixed') => {
  loading.value = true
  items.value = []
  currentMode.value = mode
  dialogVisible.value = true

  await nextTick() // 等待弹窗渲染

  // 模拟异步计算，避免卡顿
  setTimeout(() => {
    const { allArtists, allTags } = collectAllTags()

    if (mode === 'artist') {
      groupedItems.value = groupItemsByFirstLetter(allArtists)
    } else {
      groupedItems.value = groupItemsByFirstLetter(allTags)
    }
    loading.value = false
  }, 50)
}

const showArtistTags = () => processTagsAsync('artist')
const showMixedTags = () => processTagsAsync('mixed')

// 点击标签触发搜索
const handleTagClick = (item: any) => {
  let query = ''
  switch (item.type) {
    case 'artist': query = `artist:${item.name}`; break;
    case 'male': query = `male:${item.name}`; break;
    case 'female': query = `female:${item.name}`; break;
    default: query = item.name;
  }
  emit('search', query)
  dialogVisible.value = false
}

// 暴露方法给父组件 (TagGraph) 调用
defineExpose({
  dialogVisible,
  showArtistTags,
  showMixedTags,
  getGalleryStats // 让图表组件获取统计数据
})
</script>

<template>
  <el-dialog
      v-model="dialogVisible"
      :title="title"
      width="70%"
      destroy-on-close
      append-to-body
  >
    <div class="tag-list-container" v-loading="loading">
      <div v-for="(group, letter) in groupedItems" :key="letter" class="letter-group">
        <div class="letter-header">{{ letter }}</div>
        <div class="tag-cloud">
          <el-tag
              v-for="(item, index) in group"
              :key="`${letter}-${index}`"
              class="tag-item"
              :type="item.type === 'female' ? 'danger' : (item.type === 'male' ? 'primary' : 'info')"
              @click="handleTagClick(item)"
          >
            {{ item.name }} ({{ item.count }})
          </el-tag>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.tag-list-container {
  max-height: 60vh;
  overflow-y: auto;
  padding: 10px;
}
.letter-group {
  margin-bottom: 20px;
}
.letter-header {
  font-size: 18px;
  font-weight: bold;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--el-border-color);
  color: var(--el-text-color-primary);
}
.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tag-item {
  cursor: pointer;
}
</style>
