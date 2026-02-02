<script setup lang="ts">
import { computed } from 'vue'
import { StarFilled } from '@element-plus/icons-vue'
import type { Gallery } from '../types/gallery'

// 定义 Props
const props = defineProps<{
  gallery: Gallery,
  translations?: Record<string, any>
}>()

// 定义事件
const emit = defineEmits(['viewDetail', 'searchTag'])

// 1. 读取环境变量
// 注意：记得在 .env 文件里配置 VITE_SAFE_MODE=true
const isSafeMode = import.meta.env.VITE_SAFE_MODE === 'true'

// 2. 计算图片 URL (核心逻辑)
const thumbSrc = computed(() => {
  if (isSafeMode) {
    // 生成灰色占位图，带上 GID
    return `https://placehold.co/200x280/333/FFF?text=GID:${props.gallery.gid}`
  }
  return props.gallery.thumb
})

// 标题逻辑
const displayTitle = computed(() => props.gallery.title_jpn || props.gallery.title)

// 拷贝逻辑
const copyInfo = async () => {
  const text = `${displayTitle.value}\nhttps://e-hentai.org/g/${props.gallery.gid}/${props.gallery.token}`
  await navigator.clipboard.writeText(text)
  // 这里以后可以加个 ElMessage.success('已复制')
}
</script>

<template>
  <div class="gallery-card" :class="{ favorite: gallery.favorite }" @contextmenu.prevent="copyInfo">
    <p class="gallery-title" :title="displayTitle" @click="$emit('viewDetail')">
      {{ displayTitle }}
    </p>

    <div class="cover-container">
      <img
          v-if="thumbSrc"
          class="gallery-cover"
          :src="thumbSrc"
          loading="lazy"
          @click="$emit('viewDetail')"
      />

      <div v-else class="cover-placeholder">No Cover</div>

      <el-tag class="badge-pagecount" size="small" type="info" effect="dark">
        {{ gallery.filecount }} P
      </el-tag>

      <el-tag v-if="gallery.favorite" class="badge-favorite" size="small" type="warning" effect="dark">
        收藏
      </el-tag>
    </div>

    <div class="gallery-footer">
      <el-rate
          :model-value="Number(gallery.rating)"
          disabled
          size="small"
          allow-half
      />
      <el-icon class="mark-icon" :class="{ active: gallery.favorite }"><StarFilled /></el-icon>
    </div>
  </div>
</template>

<style scoped>
.gallery-card {
  width: 200px;
  padding: 8px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color-overlay); /* 适配暗黑模式背景 */
  transition: all 0.3s ease;
  cursor: pointer;
  position: relative;
}
.gallery-card.favorite {
  border-color: #e6a23c;
  box-shadow: 0 0 0 1px rgba(230, 162, 60, 0.25);
}

.gallery-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 16px rgba(0,0,0,0.2);
}

.gallery-title {
  font-size: 13px;
  font-weight: bold;
  height: 36px;
  margin: 4px 0 8px 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 18px;
  color: var(--el-text-color-primary); /* 适配文字颜色 */
}

.cover-container {
  position: relative;
  width: 100%;
  height: 280px;
  overflow: hidden;
  border-radius: 4px;
  background-color: #2d2d2f; /* 缺省背景色 */
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.gallery-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.badge-pagecount {
  position: absolute;
  left: 4px;
  bottom: 4px;
  opacity: 0.9;
}
.badge-favorite {
  position: absolute;
  right: 4px;
  top: 4px;
  opacity: 0.95;
}

.gallery-footer {
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.mark-icon {
  color: var(--el-text-color-regular);
}
.mark-icon.active {
  color: #e6a23c;
}
</style>
