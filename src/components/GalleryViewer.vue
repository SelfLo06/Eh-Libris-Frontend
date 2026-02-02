<template>
  <el-drawer
      :model-value="visible"
      @update:model-value="$emit('update:visible', $event)"
      direction="ltr"
      size="100%"
      :with-header="false"
      destroy-on-close
      class="viewer-drawer"
  >
    <div class="viewer-container" v-loading="loading">

      <div
          class="drawer-viewer-side"
          v-if="showSidebar"
      >
        <div class="sidebar-content">
          <div
              v-for="(page, index) in pages"
              :key="page.pageIndex"
              class="sidebar-item"
              :class="{ active: currentIndex === index }"
              @click="scrollToPage(index)"
              :id="`thumb-${index}`"
          >
            <div class="thumb-wrapper">
              <img
                  v-if="!isSafeMode"
                  :src="page.thumbUrl"
                  loading="lazy"
                  class="sidebar-img"
              />
              <div v-else class="safe-mode-thumb">
                <span>P{{ index + 1 }}</span>
              </div>
            </div>
            <div class="sidebar-page-num">{{ index + 1 }}</div>
          </div>

          <div class="load-more-side" v-if="hasMorePages">
            <el-button size="small" :loading="loadingMore" @click="loadMorePages">
              加载更多
            </el-button>
          </div>
        </div>
      </div>

      <div
          class="drawer-viewer-body"
          ref="viewerBodyRef"
          @scroll="handleScroll"
      >
        <div class="viewer-toolbar">
          <el-button-group>
            <el-button size="small" @click="showSidebar = !showSidebar">
              {{ showSidebar ? '隐藏侧边栏' : '显示侧边栏' }}
            </el-button>
            <el-select v-model="viewMode" size="small" style="width: 100px">
              <el-option label="卷轴模式" value="scroll" />
              <el-option label="单页模式" value="single" />
            </el-select>
            <el-select v-model="imageWidthPercent" size="small" style="width: 80px" v-if="viewMode === 'scroll'">
              <el-option label="50%" :value="50" />
              <el-option label="75%" :value="75" />
              <el-option label="90%" :value="90" />
              <el-option label="100%" :value="100" />
            </el-select>
          </el-button-group>

          <el-button circle :icon="Close" @click="$emit('update:visible', false)" class="close-btn" />
        </div>

        <div class="image-list-container" :class="viewMode">

          <template v-if="viewMode === 'scroll'">
            <div
                v-for="(page, index) in pages"
                :key="page.pageIndex"
                class="image-wrapper"
                :id="`page-${index}`"
                :style="{ width: imageWidthPercent + '%' }"
            >
              <ViewerImage
                  :page="page"
                  :index="index"
                  :is-safe-mode="isSafeMode"
                  :is-visible="Boolean(isVisibleMap[index])"
              />
              <div class="page-footer">{{ index + 1 }} / {{ totalPages }}</div>
            </div>
          </template>

          <template v-else>
            <div class="single-page-wrapper">
              <ViewerImage
                  v-if="currentPage"
                  :page="currentPage"
                  :index="currentIndex"
                  :is-safe-mode="isSafeMode"
                  :is-visible="true"
              />
              <div class="single-nav">
                <el-button @click="prevPage" :disabled="currentIndex <= 0">上一页</el-button>
                <span>{{ currentIndex + 1 }} / {{ totalPages }}</span>
                <el-button @click="nextPage" :disabled="currentIndex >= totalPages - 1">下一页</el-button>
              </div>
            </div>
          </template>

          <div class="scroll-loader" v-if="hasMorePages && viewMode === 'scroll'">
            <el-button :loading="loadingMore" @click="loadMorePages">加载下一章目录</el-button>
          </div>

        </div>
      </div>

    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { Close } from '@element-plus/icons-vue'
import { fetchGalleryPages, type GalleryPage } from '../api/reader'
import ViewerImage from './ViewerImage.vue' // 需要新建这个子组件

const props = defineProps<{
  visible: boolean
  gid: number
  token: string
  totalPages: number // 画廊总页数，用于计算进度
}>()

const emit = defineEmits(['update:visible'])

// 状态
const loading = ref(false)
const loadingMore = ref(false)
const pages = ref<GalleryPage[]>([])
const currentPageChunk = ref(0) // 当前加载到了第几“块”目录 (EH一页目录40张图)
const hasMorePages = computed(() => pages.value.length < props.totalPages)

// 视图控制
const showSidebar = ref(true)
const viewMode = ref<'scroll' | 'single'>('scroll')
const imageWidthPercent = ref(75)
const currentIndex = ref(0)
const isSafeMode = import.meta.env.VITE_SAFE_MODE === 'true'

// 虚拟滚动/懒加载控制
const isVisibleMap = ref<Record<number, boolean>>({})
const viewerBodyRef = ref<HTMLElement | null>(null)
const currentPage = computed<GalleryPage | null>(() => pages.value[currentIndex.value] ?? null)

// 初始化加载
const init = async () => {
  loading.value = true
  pages.value = []
  currentPageChunk.value = 0
  isVisibleMap.value = {}

  try {
    const res = await fetchGalleryPages(props.gid, props.token, 0)
    pages.value = res.data
    // 初始化第一页可见
    isVisibleMap.value[0] = true
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

// 组件挂载时，如果已经是可见状态，立即初始化
onMounted(() => {
  if (props.visible) {
    init()
  }
})

watch(() => props.visible, (val) => {
  if (val && pages.value.length === 0) {
    init()
  }
})

// 加载更多目录 (当滚动到底部时)
const loadMorePages = async () => {
  if (loadingMore.value || !hasMorePages.value) return
  loadingMore.value = true
  try {
    currentPageChunk.value++
    const res = await fetchGalleryPages(props.gid, props.token, currentPageChunk.value)
    pages.value.push(...res.data)
  } catch (e) {
    console.error(e)
    currentPageChunk.value-- // 回滚
  } finally {
    loadingMore.value = false
  }
}

// 滚动监听 (核心：计算当前页码 + 触发懒加载)
const handleScroll = () => {
  if (viewMode.value !== 'scroll' || !viewerBodyRef.value) return

  const container = viewerBodyRef.value
  const children = container.querySelectorAll('.image-wrapper')

  // 1. 简单的可视区域检测 (IntersectionObserver 的手动实现版)
  children.forEach((el, idx) => {
    const rect = el.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()

    // 如果图片进入了视口 (或者接近视口)
    const isVisible = rect.top < containerRect.bottom + 500 && rect.bottom > containerRect.top - 500

    if (isVisible) {
      // 标记为可见，ViewerImage 组件会响应这个变化去加载大图
      isVisibleMap.value[idx] = true

      // 更新当前页码 (取屏幕中间那张)
      if (rect.top < containerRect.height / 2 && rect.bottom > containerRect.height / 2) {
        currentIndex.value = idx
      }
    }
  })

  // 2. 触底加载更多目录
  if (container.scrollHeight - container.scrollTop - container.clientHeight < 200) {
    loadMorePages()
  }
}

// 导航逻辑
const scrollToPage = (index: number) => {
  currentIndex.value = index
  if (viewMode.value === 'scroll') {
    const el = document.getElementById(`page-${index}`)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }
}

const prevPage = () => {
  if (currentIndex.value > 0) currentIndex.value--
}
const nextPage = () => {
  if (currentIndex.value < props.totalPages - 1) {
    currentIndex.value++
    // 单页模式下如果翻到了未加载的目录，需要自动加载
    if (currentIndex.value >= pages.value.length) {
      loadMorePages()
    }
  }
}

</script>

<style scoped>
.reader-container {
  height: 100vh;
  width: 100vw;
  background-color: var(--el-bg-color); /* 建议改为 #1a1a1a 或深色，阅读体验更好 */
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* --- Header --- */
.reader-header {
  flex: 0 0 50px;
  background-color: var(--el-bg-color-overlay);
  border-bottom: 1px solid var(--el-border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  z-index: 200;
}
.slide-down-enter-active, .slide-down-leave-active { transition: all 0.3s ease; }
.slide-down-enter-from, .slide-down-leave-to { margin-top: -50px; }

.divider { width: 1px; height: 16px; background: var(--el-border-color); margin: 0 12px; }
.center { display: flex; align-items: center; }

/* --- Body --- */
.reader-body {
  flex: 1;
  display: flex;
  overflow: hidden; /* 关键：防止整个页面出现滚动条 */
  position: relative;
  height: calc(100vh - 50px); /* 显式声明高度 */
}

/* Sidebar */
.sidebar {
  width: 140px;
  background-color: var(--el-fill-color-light);
  border-right: 1px solid var(--el-border-color);
  display: flex; flex-direction: column; flex-shrink: 0;
  height: 100%;
}
.sidebar-scroll {
  flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px;
}
.sidebar-item { cursor: pointer; opacity: 0.6; transition: 0.2s; text-align: center; }
.sidebar-item.active { opacity: 1; color: var(--el-color-primary); }

/* 修复缩略图容器：强制宽高比，防止坍塌 */
.thumb-wrapper {
  width: 100%;
  aspect-ratio: 2/3; /* 关键：固定比例 */
  background: #000;
  border-radius: 4px;
  overflow: hidden;
  border: 2px solid transparent;
  position: relative;
  display: flex;           /* 新增 */
  justify-content: center; /* 新增 */
  align-items: center;     /* 新增 */
}
.sidebar-item.active .thumb-wrapper { border-color: var(--el-color-primary); }
.thumb-wrapper img {
  width: 100%; height: 100%; object-fit: cover; display: block;
}

/* --- Viewport (Core) --- */
.reader-viewport {
  flex: 1;
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background-color: #333; /* 图片背景深色，防闪瞎眼 */
}

/* === 1. 横向卷轴 (Scroll-X) === */
.reader-viewport.scroll-x {
  overflow-x: auto; overflow-y: hidden;
  scroll-snap-type: x mandatory;
}
.reader-viewport.scroll-x .scroll-track {
  display: flex; flex-direction: row;
  height: 100%; /* 关键：强制高度撑满 */
  align-items: center;
  gap: 16px;
  padding: 0 16px;
}
.reader-viewport.scroll-x .page-wrapper {
  flex-shrink: 0;
  height: 100%; /* wrapper 撑满视口 */
  width: auto;
  display: flex; justify-content: center; align-items: center;
  scroll-snap-align: center;
}

/* === 2. 竖向卷轴 (Scroll) === */
.reader-viewport.scroll {
  overflow-y: auto; overflow-x: hidden;
}
.reader-viewport.scroll .scroll-track {
  display: flex; flex-direction: column; align-items: center;
  width: 100%; padding: 20px 0;
}
.reader-viewport.scroll .page-wrapper {
  width: 100%;
  display: flex; justify-content: center;
  margin-bottom: 10px;
}

/* === 3. 双页模式 (Double) === */
.reader-viewport.double {
  display: flex; align-items: center; justify-content: center;
}
.reader-viewport.double .scroll-track {
  width: 100%; height: 100%;
  display: flex; justify-content: center; align-items: center;
}
.reader-viewport.double .page-wrapper {
  display: flex;
  flex-direction: row-reverse;
  justify-content: center;
  align-items: center;
  width: 100%; height: 100%; /* 关键：撑满 */
}

/* === 适应模式逻辑 (Fit Modes) - 这里的修复最关键 === */

/* A. 适应高度 (Fit Height) - 默认 */
/* 修复：给图片加 max-width 限制，防止横图撑爆 */
.reader-viewport.fit-height :deep(.real-image) {
  height: 100%;
  width: auto;
  max-width: 100%; /* 关键修复：防止图片宽度超过容器 */
  object-fit: contain;
}
/* 竖向模式下的适应高度：实际上是限制最大屏高 */
.reader-viewport.scroll.fit-height :deep(.real-image) {
  height: auto;
  max-height: 100vh;
  max-width: 100%;
}

/* B. 适应宽度 (Fit Width) */
/* 修复：强制宽度 100%，高度自动 */
.reader-viewport.fit-width .page-wrapper {
  width: 100%; height: 100%;
  overflow-y: auto; /* 允许内部滚动 */
  align-items: flex-start; /* 顶对齐 */
}
.reader-viewport.fit-width :deep(.real-image) {
  width: 100% !important;
  height: auto !important;
  object-fit: contain;
}
/* 针对 scroll 模式的特殊处理 */
.reader-viewport.scroll.fit-width .page-wrapper {
  overflow-y: visible;
}

/* C. 适应窗口 (Fit Window) */
/* 修复：同时限制宽高 */
.reader-viewport.fit-window :deep(.real-image) {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}

/* Touch Layer */
.touch-layer { position: absolute; inset: 0; z-index: 10; pointer-events: none; }
.touch-zone { position: absolute; height: 100%; pointer-events: auto; }
.touch-zone.left { left: 0; width: 30%; cursor: w-resize; }
.touch-zone.right { right: 0; width: 30%; cursor: e-resize; }
.touch-zone.center { left: 30%; width: 40%; cursor: pointer; }

.spacer { height: 100px; flex-shrink: 0; }
</style>
