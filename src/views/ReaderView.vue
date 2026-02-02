<template>
  <div class="reader-container" :class="{ 'hide-cursor': !showControls }">

    <transition name="slide-down">
      <div class="reader-header" v-show="showControls" @click.stop>

        <div class="left">
          <el-button circle :icon="Back" @click="$router.back()" title="返回列表" />
          <el-button
              circle
              :icon="showSidebar ? Expand : Fold"
              @click="showSidebar = !showSidebar"
              :title="showSidebar ? '隐藏侧边栏' : '显示侧边栏'"
              style="margin-left: 10px"
          />
          <span class="title-info">{{ progressText }} / {{ totalPages }}</span>
        </div>

        <div class="center">
          <el-radio-group v-model="viewMode" size="small" @change="handleModeChange">
            <el-radio-button value="scroll-x">横向</el-radio-button>
            <el-radio-button value="scroll">竖向</el-radio-button>
            <el-radio-button value="single">单页</el-radio-button> <el-radio-button value="double">双页</el-radio-button>
          </el-radio-group>

          <div class="divider"></div>

          <el-dropdown @command="handleFitChange" trigger="click">
            <el-button size="small" round>
              {{ fitModeLabels[fitMode] }}
              <el-icon class="el-icon--right"><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="height">适应高度 (推荐)</el-dropdown-item>
                <el-dropdown-item command="width">适应宽度 (长条)</el-dropdown-item>
                <el-dropdown-item command="window">适应窗口 (完整)</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>

        <div class="right">
          <el-button circle size="small" :icon="isDark ? Sunny : Moon" @click="toggleTheme" />
          <el-switch v-model="isSafeMode" active-text="安全" style="margin-left: 12px"/>
        </div>
      </div>
    </transition>

    <div class="reader-body">

      <transition name="slide-width">
        <div class="sidebar" v-show="showSidebar">
          <div class="sidebar-scroll" ref="sidebarScrollRef">

            <div
                v-for="(page, index) in pages"
                :key="page.pageUrl"
                class="sidebar-item"
                :class="{ active: isCurrentInView(index) }"
                @click="jumpToPage(index)"
                :id="`thumb-${index}`"
            >
              <div class="thumb-wrapper">
                <template v-if="!isSafeMode && page.thumbUrl">
                  <div
                      v-if="page.thumbStyle && (page.thumbStyle.includes('margin') || page.thumbStyle.includes('background'))"
                      class="sprite-thumb"
                      :style="formatSpriteStyle(page.thumbUrl, page.thumbStyle)"
                  ></div>

                  <img
                      v-else
                      :src="page.thumbUrl"
                      loading="lazy"
                      referrerpolicy="no-referrer"
                      @error="onThumbError($event)"
                  />
                </template>

                <div v-else class="thumb-placeholder">
                  <span>{{ index + 1 }}</span>
                </div>
              </div>
              <span class="page-num">{{ index + 1 }}</span>
            </div>

            <div v-if="isLoading" class="sidebar-loading">
              <el-icon class="is-loading"><Loading /></el-icon>
            </div>

          </div>
        </div>
      </transition>

      <div
          class="reader-viewport"
          :class="[viewMode, `fit-${fitMode}`]"
          ref="scrollContainer"
          @click="handleContentClick"
          @wheel="handleWheel"
      >
        <div class="scroll-track">

          <div
              v-for="(group, gIndex) in displayGroups"
              :key="group.id"
              class="page-wrapper observe-target"
              :data-group-index="gIndex"
              :id="`group-${gIndex}`"
              v-show="isGroupVisible(gIndex)"
          >
            <template v-for="page in group.pages" :key="page.pageUrl">
              <ViewerImage
                  :page="page"
                  :index="pages.indexOf(page)"
                  :is-safe-mode="isSafeMode"
                  :is-visible="true"
                  :cached-url="urlCache[pages.indexOf(page)]"
                  @update-cache="handleUpdateCache"
              />
            </template>
          </div>

          <div class="spacer" v-if="!isFlipMode"></div>

          <div class="loading-indicator" @click="retryLoad" v-if="!isFlipMode">
            <span v-if="isLoading">
               <el-icon class="is-loading"><Loading /></el-icon> 正在获取更多...
            </span>
            <span v-else-if="!hasMore" style="opacity: 0.5">—— 已加载全部 ——</span>
          </div>
        </div>

        <div class="touch-layer" v-if="isFlipMode">
          <div class="touch-zone left" @click.stop="prevGroup" title="上一页 (←)"></div>
          <div class="touch-zone center" @click.stop="toggleControls"></div>
          <div class="touch-zone right" @click.stop="nextGroup" title="下一页 (→)"></div>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// --- 1. Imports ---
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Sunny, Moon, Back, Fold, Expand, ArrowDown, Loading } from '@element-plus/icons-vue'
import { useGalleryStore } from '../store/galleryStore'
import { storeToRefs } from 'pinia'
import { fetchGalleryPages, saveReadingProgress, type GalleryPage } from '../api/reader'
import ViewerImage from '../components/ViewerImage.vue'

// --- 2. Types 定义 ---
// 新增 'single' 模式
type ViewMode = 'scroll' | 'scroll-x' | 'single' | 'double'
type FitMode = 'width' | 'height' | 'window'
interface PageGroup {
  id: string;
  pages: GalleryPage[];
  isSpread: boolean
}

// --- 3. 初始化 (Setup) ---
const route = useRoute()
const gid = Number(route.params.gid)
const token = route.params.token as string
const store = useGalleryStore()
const { isDark } = storeToRefs(store)
const { toggleTheme } = store

// --- 4. 状态管理 (State) ---

// > 数据
const pages = ref<GalleryPage[]>([])
const loadedPages = ref(new Set<number>())

// > 视图
const viewMode = ref<ViewMode>('scroll-x')
const fitMode = ref<FitMode>('height')
const showControls = ref(true)
const showSidebar = ref(true)
const isSafeMode = ref(import.meta.env.VITE_SAFE_MODE === 'true')

// > 索引
const currentIndex = ref(0)
const currentGroupIndex = ref(0)

// > 缓存与状态
const urlCache = ref<Record<number, string>>({})
const isLoading = ref(false)
const hasMore = ref(true)
let saveProgressTimer: number | null = null
const READER_SETTINGS_KEY = 'eh_libris_reader_settings'

// > DOM
const scrollContainer = ref<HTMLElement | null>(null)
const sidebarScrollRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

const fitModeLabels = { height: '适应高度', width: '适应宽度', window: '适应窗口' }

// --- 5. 核心计算属性 (Computed) ---

// 是否为翻页模式 (单页 or 双页)
const isFlipMode = computed(() => viewMode.value === 'single' || viewMode.value === 'double')

/**
 * 分组逻辑：
 * - Double: 2张一组
 * - Single/Scroll: 1张一组
 */
const displayGroups = computed<PageGroup[]>(() => {
  const list = pages.value || []
  if (list.length === 0) return []

  // 单页 or 卷轴模式 -> 1图1组
  if (viewMode.value !== 'double') {
    return list.map(p => ({
      id: `p-${p.pageUrl}`,
      pages: [p],
      isSpread: false
    }))
  }

  // 双页模式 -> 2图1组
  const groups: PageGroup[] = []
  for (let i = 0; i < list.length; i += 2) {
    const p1 = list[i]
    const p2 = list[i+1]
    if (!p1) continue
    const id = `g-${p1.pageUrl}`
    if (p2) groups.push({ id, pages: [p1, p2], isSpread: true })
    else groups.push({ id, pages: [p1], isSpread: false })
  }
  return groups
})

const totalPages = computed(() => pages.value.length)
const progressText = computed(() => {
  const group = displayGroups.value[currentGroupIndex.value]
  if (!group) return 'Loading...'
  const firstPage = group.pages[0]
  const lastPage = group.pages[group.pages.length - 1]
  if (!firstPage || !lastPage) return 'Loading...'

  const start = pages.value.indexOf(firstPage) + 1
  const end = pages.value.indexOf(lastPage) + 1
  return start === end ? `P${start}` : `P${start}-${end}`
})

// --- 6. 数据加载逻辑 ---

const loadPage = async (pageIdx: number) => {
  if (loadedPages.value.has(pageIdx) || isLoading.value || !hasMore.value) return

  loadedPages.value.add(pageIdx)
  isLoading.value = true

  try {
    const res = await fetchGalleryPages(gid, token, pageIdx)
    if (Array.isArray(res.data) && res.data.length > 0) {
      // 严格去重
      const existingUrls = new Set(pages.value.map(p => p.pageUrl))
      const newPages = res.data.filter(p => !existingUrls.has(p.pageUrl))

      if (newPages.length > 0) {
        pages.value.push(...newPages)
      } else {
        hasMore.value = false
        // 默默停止，不再弹窗打扰用户
      }
      nextTick(() => setupObserver())
    } else {
      hasMore.value = false
    }
  } catch (error) {
    console.error(error)
  } finally {
    isLoading.value = false
  }
}

const retryLoad = () => {
  if (!isLoading.value) {
    const maxLoaded = Math.max(-1, ...Array.from(loadedPages.value))
    loadedPages.value.delete(maxLoaded + 1)
    hasMore.value = true
    loadPage(maxLoaded + 1)
  }
}

const loadNextBatch = () => {
  const maxLoaded = Math.max(-1, ...Array.from(loadedPages.value))
  loadPage(maxLoaded + 1)
}

const maybePrefetchForFlipMode = () => {
  if (!isFlipMode.value || !hasMore.value || isLoading.value) return
  if (displayGroups.value.length === 0) return

  // 翻页模式下，接近末尾时就预加载，避免卡在最后几页
  const remaining = displayGroups.value.length - 1 - currentGroupIndex.value
  if (remaining <= 3) {
    loadNextBatch()
  }
}

const ensurePageReady = async (targetIndex: number) => {
  if (targetIndex <= 0) return

  let guard = 0
  while (hasMore.value && pages.value.length <= targetIndex && guard < 20) {
    const before = pages.value.length
    const nextBackendPage = Math.max(...Array.from(loadedPages.value)) + 1
    await loadPage(nextBackendPage)

    if (pages.value.length === before) {
      break
    }
    guard += 1
  }
}

const flushSaveProgress = async () => {
  try {
    await saveReadingProgress(gid, currentIndex.value)
  } catch (error) {
    console.error(error)
  }
}

const scheduleSaveProgress = () => {
  if (saveProgressTimer !== null) {
    window.clearTimeout(saveProgressTimer)
  }

  saveProgressTimer = window.setTimeout(() => {
    flushSaveProgress()
    saveProgressTimer = null
  }, 800)
}

const restoreReaderSettings = () => {
  try {
    const raw = localStorage.getItem(READER_SETTINGS_KEY)
    if (!raw) return

    const parsed = JSON.parse(raw) as { viewMode?: ViewMode; fitMode?: FitMode }
    if (parsed.viewMode && ['scroll', 'scroll-x', 'single', 'double'].includes(parsed.viewMode)) {
      viewMode.value = parsed.viewMode
    }
    if (parsed.fitMode && ['width', 'height', 'window'].includes(parsed.fitMode)) {
      fitMode.value = parsed.fitMode
    }
  } catch (error) {
    console.error(error)
  }
}

const persistReaderSettings = () => {
  const payload = JSON.stringify({
    viewMode: viewMode.value,
    fitMode: fitMode.value
  })
  localStorage.setItem(READER_SETTINGS_KEY, payload)
}

const init = async () => {
  restoreReaderSettings()
  await loadPage(0)

  if (pages.value.length >= 20) {
    loadPage(1)
  }

  const rawQueryPage = route.query.page
  if (rawQueryPage !== undefined) {
    const queryPage = Number(rawQueryPage)
    if (Number.isInteger(queryPage) && queryPage >= 0) {
      await ensurePageReady(queryPage)
      const safeIndex = Math.min(queryPage, Math.max(pages.value.length - 1, 0))
      await nextTick()
      jumpToPage(safeIndex)
    }
  }

  window.addEventListener('keydown', handleKeydown)
}

watch(currentIndex, () => {
  scheduleSaveProgress()
})

watch(currentGroupIndex, () => {
  maybePrefetchForFlipMode()
})

onMounted(() => init())
onUnmounted(() => {
  if (observer) observer.disconnect()
  window.removeEventListener('keydown', handleKeydown)

  if (saveProgressTimer !== null) {
    window.clearTimeout(saveProgressTimer)
    saveProgressTimer = null
  }
  flushSaveProgress()
})

// --- 7. 键盘控制 (Key Handler) ---
// 核心修复：防止方向键触发浏览器原生滚动
const handleKeydown = (e: KeyboardEvent) => {
  if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return

  // 拦截默认滚动行为
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
    e.preventDefault()
  }

  // 映射按键
  switch (e.key) {
    case 'Escape':
      // ESC 直接返回上一级（详情页或列表页）
      window.history.back()
      break
    case 'ArrowRight':
    case 'ArrowDown': // 下键现在只翻页，不乱飞
    case ' ':
      nextGroup()
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      prevGroup()
      break
  }
}

// --- 8. 观察者与滚动 ---

const setupObserver = () => {
  if (observer) observer.disconnect()
  const options = { root: scrollContainer.value, rootMargin: '200px', threshold: 0.1 }

  observer = new IntersectionObserver((entries) => {
    if (isFlipMode.value) return

    const visibleGroupIndexes = entries
        .filter(entry => entry.isIntersecting)
        .map(entry => Number((entry.target as HTMLElement).dataset.groupIndex))
        .filter(idx => !Number.isNaN(idx))
        .sort((a, b) => a - b)

    if (visibleGroupIndexes.length === 0) return

    const firstVisible = visibleGroupIndexes[0]
    if (firstVisible !== undefined && currentGroupIndex.value !== firstVisible) {
      currentGroupIndex.value = firstVisible
      const group = displayGroups.value[firstVisible]
      const firstPage = group?.pages[0]
      if (firstPage) {
        currentIndex.value = pages.value.indexOf(firstPage)
        syncSidebar(currentIndex.value)
      }
    }

    const tailVisible = visibleGroupIndexes[visibleGroupIndexes.length - 1]
    if (
        tailVisible !== undefined &&
        hasMore.value &&
        !isLoading.value &&
        tailVisible >= displayGroups.value.length - 4
    ) {
      const maxLoaded = Math.max(-1, ...Array.from(loadedPages.value))
      loadPage(maxLoaded + 1)
    }
  }, options)

  const targets = document.querySelectorAll('.observe-target')
  targets.forEach(el => observer?.observe(el))
}

// --- 9. 交互控制 ---

// 辅助：控制组的显示/隐藏 (PPT模式)
const isGroupVisible = (gIndex: number) => {
  if (isFlipMode.value) {
    return gIndex === currentGroupIndex.value
  }
  return true
}

// 切换模式
const handleModeChange = () => {
  // 关键：失去焦点，防止键盘继续控制 Radio
  (document.activeElement as HTMLElement)?.blur()
  persistReaderSettings()

  nextTick(() => {
    setupObserver()
    jumpToPage(currentIndex.value)
  })
}

// 跳转逻辑
const jumpToPage = (imgIndex: number) => {
  let gIndex = 0
  if (viewMode.value === 'double') {
    gIndex = displayGroups.value.findIndex(g => g.pages.some(p => pages.value.indexOf(p) === imgIndex))
  } else {
    gIndex = imgIndex
  }
  if (gIndex < 0) gIndex = 0

  currentGroupIndex.value = gIndex
  currentIndex.value = imgIndex

  const el = document.getElementById(`group-${gIndex}`)
  // 仅卷轴模式需要滚动
  if (el && !isFlipMode.value) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  syncSidebar(imgIndex)
}

// 下一页
const nextGroup = () => {
  if (currentGroupIndex.value < displayGroups.value.length - 1) {
    const nextIdx = currentGroupIndex.value + 1
    currentGroupIndex.value = nextIdx
    const nextPage = displayGroups.value[nextIdx]?.pages[0]
    if (!nextPage) return
    currentIndex.value = pages.value.indexOf(nextPage)

    if (!isFlipMode.value) {
      document.getElementById(`group-${nextIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    syncSidebar(currentIndex.value)

    // 翻页模式预加载
    maybePrefetchForFlipMode()
  } else if (hasMore.value && !isLoading.value) {
    // 已到当前末组时，继续尝试加载下一批，防止“卡住不动”
    loadNextBatch()
  }
}

// 上一页
const prevGroup = () => {
  if (currentGroupIndex.value > 0) {
    const prevIdx = currentGroupIndex.value - 1
    currentGroupIndex.value = prevIdx
    const prevPage = displayGroups.value[prevIdx]?.pages[0]
    if (!prevPage) return
    currentIndex.value = pages.value.indexOf(prevPage)

    if (!isFlipMode.value) {
      document.getElementById(`group-${prevIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    syncSidebar(currentIndex.value)
  }
}

const syncSidebar = (imgIndex: number) => {
  if (!showSidebar.value || !sidebarScrollRef.value) return
  const thumbEl = document.getElementById(`thumb-${imgIndex}`)
  if (thumbEl) thumbEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const isCurrentInView = (imgIndex: number) => {
  const group = displayGroups.value[currentGroupIndex.value]
  return group?.pages.some(p => pages.value.indexOf(p) === imgIndex)
}

const handleFitChange = (cmd: FitMode) => fitMode.value = cmd
watch(fitMode, () => persistReaderSettings())
const toggleControls = () => showControls.value = !showControls.value
const handleContentClick = () => { if (!isFlipMode.value) toggleControls() }
const handleWheel = (e: WheelEvent) => {
  if (viewMode.value === 'scroll-x' && scrollContainer.value && !e.shiftKey) {
    scrollContainer.value.scrollLeft += e.deltaY * 5
  }
}
const handleUpdateCache = (p: { index: number, url: string }) => { urlCache.value[p.index] = p.url }
const onThumbError = (e: Event) => { (e.target as HTMLImageElement).style.opacity = '0.3' }

// 雪碧图样式处理 (保留你提供的逻辑)
const formatSpriteStyle = (url: string, rawStyle: string) => {
  return rawStyle + `; background-image: url(${url}) !important; position: relative;`
}
</script>

<style scoped>
/* ---------------------------------
   CSS 样式表
   ---------------------------------
*/

/* 全局容器 */
.reader-container {
  height: 100vh; width: 100vw;
  background-color: var(--el-bg-color);
  display: flex; flex-direction: column;
  overflow: hidden;
}
.hide-cursor .reader-viewport { cursor: none; }

/* 头部 */
.reader-header {
  flex: 0 0 50px;
  background-color: var(--el-bg-color-overlay);
  border-bottom: 1px solid var(--el-border-color);
  display: flex; justify-content: space-between; align-items: center;
  padding: 0 20px; z-index: 200;
}
.slide-down-enter-active, .slide-down-leave-active { transition: all 0.3s ease; }
.slide-down-enter-from, .slide-down-leave-to { margin-top: -50px; }
.divider { width: 1px; height: 16px; background: var(--el-border-color); margin: 0 12px; }
.center { display: flex; align-items: center; }

/* 侧边栏 */
.reader-body { flex: 1; display: flex; overflow: hidden; position: relative; height: calc(100vh - 50px); }
.sidebar {
  width: 130px; /* 修改：稍微收窄，减少黑边 */
  background-color: var(--el-fill-color-light);
  border-right: 1px solid var(--el-border-color);
  display: flex; flex-direction: column; flex-shrink: 0;
  height: 100%;
}
.sidebar-scroll { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.sidebar-item { cursor: pointer; opacity: 0.6; transition: 0.2s; text-align: center; }
.sidebar-item.active { opacity: 1; color: var(--el-color-primary); }
.thumb-wrapper {
  width: 100%;
  aspect-ratio: 2/3;
  background-color: transparent;
  border-radius: 4px;
  overflow: hidden;
  border: 2px solid transparent;
  position: relative;
  display: flex; justify-content: center; align-items: center;
}

.sidebar-item.active .thumb-wrapper {
  border-color: var(--el-color-primary);
  /* 选中时加个阴影让它浮起来 */
  box-shadow: 0 0 8px var(--el-color-primary-light-5);
  background-color: var(--el-color-primary-light-9); /* 选中底色 */
}

.thumb-wrapper img {
  width: 100%; height: 100%; object-fit: cover; display: block;
}

/* 新增：雪碧图放大逻辑 */
.sprite-thumb {
  transform: scale(1.2); /* 侧边栏可以放大更多一点 (1.2倍) */
  transform-origin: center;
}
.sidebar-loading { font-size: 20px; color: var(--el-color-primary); padding: 10px; text-align: center; }

/* ------------------------------
   核心视口 Viewport
  ------------------------------
*/
.reader-viewport { flex: 1; width: 100%; height: 100%; position: relative; overflow: hidden; background-color: #333; }

/* 1. 横向卷轴 */
.reader-viewport.scroll-x { overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; }
.reader-viewport.scroll-x .scroll-track { display: flex; flex-direction: row; height: 100%; align-items: center; gap: 16px; padding: 0 16px; }
.reader-viewport.scroll-x .page-wrapper { flex-shrink: 0; height: 100%; width: auto; display: flex; justify-content: center; align-items: center; scroll-snap-align: center; }

/* 2. 竖向卷轴 */
.reader-viewport.scroll { overflow-y: auto; overflow-x: hidden; }
.reader-viewport.scroll .scroll-track { display: flex; flex-direction: column; align-items: center; width: 100%; padding: 20px 0; }
.reader-viewport.scroll .page-wrapper { width: 100%; display: flex; justify-content: center; margin-bottom: 10px; }

/* 3. 翻页模式 (单页/双页) */
.reader-viewport.single,
.reader-viewport.double { display: flex; align-items: center; justify-content: center; }

.reader-viewport.single .scroll-track,
.reader-viewport.double .scroll-track {
  width: 100%; height: 100%;
  display: flex; justify-content: center; align-items: center;
  position: relative;
}

.reader-viewport.single .page-wrapper,
.reader-viewport.double .page-wrapper {
  display: flex;
  justify-content: center; align-items: center;
  width: 100%; height: 100%;
  position: absolute; top:0; left:0;
  pointer-events: none;
}
.reader-viewport.single .page-wrapper > *,
.reader-viewport.double .page-wrapper > * { pointer-events: auto; }

/* 双页优化：反转顺序(日漫向左)，增加间距 */
.reader-viewport.double .page-wrapper {
  flex-direction: row-reverse;
  gap: 10px; /* 关键：两张图片尽量靠近但不直接相接 */
}

/* 适应模式逻辑 */
.reader-viewport.fit-height :deep(.real-image) { height: 100%; width: auto; max-width: 100%; object-fit: contain; }
.reader-viewport.scroll.fit-height :deep(.real-image) { height: auto; max-height: 100vh; max-width: 100%; }
.reader-viewport.fit-width .page-wrapper { width: 100%; height: 100%; overflow-y: auto; align-items: flex-start; }
.reader-viewport.fit-width :deep(.real-image) { width: 100% !important; height: auto !important; object-fit: contain; }
.reader-viewport.scroll.fit-width .page-wrapper { overflow-y: visible; }
.reader-viewport.fit-window :deep(.real-image) { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; }

/* 交互层 */
.touch-layer { position: absolute; inset: 0; z-index: 10; pointer-events: none; }
.touch-zone { position: absolute; height: 100%; pointer-events: auto; }
.touch-zone.left { left: 0; width: 30%; cursor: w-resize; }
.touch-zone.right { right: 0; width: 30%; cursor: e-resize; }
.touch-zone.center { left: 30%; width: 40%; cursor: pointer; }

/* 加载指示器 */
.spacer { height: 100px; flex-shrink: 0; }
.loading-indicator {
  width: 100%; text-align: center;
  padding: 20px; color: #888;
  flex-shrink: 0; cursor: pointer; user-select: none;
}
.load-error { color: #f56c6c; }
</style>
