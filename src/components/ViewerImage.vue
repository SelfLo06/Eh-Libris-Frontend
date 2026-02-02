<template>
  <div class="viewer-image-box" v-loading="loading">
    <div v-if="isSafeMode" class="safe-placeholder">
      <el-icon :size="40"><View /></el-icon>
      <p>Safe Mode</p>
      <p>P{{ index + 1 }}</p>
    </div>

    <img
        v-else-if="currentUrl"
        :src="currentUrl"
        class="real-image"
        @error="handleError"
        draggable="false"
    />

    <div v-else-if="error" class="error-placeholder" @click="loadRealUrl">
      <p>加载失败 (点击重试)</p>
    </div>

    <div v-else class="loading-placeholder"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import { View } from '@element-plus/icons-vue'
import { fetchTrueImageUrl, type GalleryPage } from '../api/reader'

const props = defineProps<{
  page: GalleryPage
  index: number
  isSafeMode: boolean
  isVisible: boolean
  cachedUrl?: string //  接收父组件传来的缓存
}>()

const emit = defineEmits(['update-cache']) //  通知父组件缓存

const loading = ref(false)
const internalUrl = ref('') // 组件内部的 URL (如果父组件没传缓存)
const error = ref(false)

// 优先使用缓存，否则使用内部 fetch 的结果
const currentUrl = computed(() => props.cachedUrl || internalUrl.value)

const loadRealUrl = async () => {
  if (props.isSafeMode) return
  if (currentUrl.value) return // 有链接就不请求
  if (loading.value) return

  loading.value = true
  error.value = false

  try {
    const res = await fetchTrueImageUrl(props.page.pageUrl)
    const url = res.data.url
    internalUrl.value = url
    //  拿到链接后，立刻告诉父组件存起来！
    emit('update-cache', { index: props.index, url: url })
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

// 监听: 可见性变化 或 安全模式关闭时 触发加载
watch([() => props.isVisible, () => props.isSafeMode], ([visible, safe]) => {
  if (visible && !safe && !currentUrl.value) {
    loadRealUrl()
  }
})

onMounted(() => {
  if (props.isVisible && !props.isSafeMode && !currentUrl.value) {
    loadRealUrl()
  }
})

const handleError = () => { error.value = true }
</script>

<style scoped>
.viewer-image-box {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden; /* 防止溢出 */
}

/* 图片自适应 */
.real-image {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain; /* 保证图片完整显示，不裁切 */
  display: block;
}

.safe-placeholder, .error-placeholder {
  width: 100%;
  height: 100%;
  min-height: 300px;
  background: #1a1a1a;
  color: #666;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  border: 1px dashed #333;
}
</style>