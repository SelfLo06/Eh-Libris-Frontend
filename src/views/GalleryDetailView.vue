<template>
  <div class="detail-page">
    <div class="page-header">
      <el-page-header @back="goBack">
        <template #content>
          <span class="header-text">画廊详情</span>
        </template>
        <template #extra>
          <div class="header-actions">
            <el-tooltip :content="isDark ? '切换亮色' : '切换暗色'" placement="bottom">
              <el-button circle :icon="isDark ? Sunny : Moon" @click="toggleTheme" />
            </el-tooltip>
          </div>
        </template>
      </el-page-header>
    </div>

    <div v-if="!gallery" class="empty-state">
      <el-empty description="未找到画廊数据">
        <template #default>
          <p>可能是直接刷新了页面导致缓存丢失。</p>
          <el-button type="primary" @click="goBack">返回首页</el-button>
        </template>
      </el-empty>
    </div>

    <div v-else class="content-container">
      <el-row :gutter="40">

        <el-col :span="6" :xs="24" :sm="8" :md="6">
          <div class="left-panel">
            <div class="cover-wrapper">
              <img :src="coverSrc" class="cover-img" alt="cover" referrerpolicy="no-referrer" />
              <div class="rating-bar">
                <el-rate :model-value="Number(gallery.rating)" disabled allow-half text-color="#ff9900" />
                <span class="rating-text">{{ gallery.rating }}</span>
              </div>
            </div>

            <div class="action-buttons">
              <el-button type="success" size="large" :icon="Monitor" class="read-btn" @click="startReading(0)">
                {{ startReadingLabel }}
              </el-button>
              <el-button
                  :type="isFavorite ? 'warning' : 'info'"
                  plain
                  @click="toggleFavorite"
                  :loading="favoriteLoading"
              >
                {{ isFavorite ? '取消收藏' : '收藏' }}
              </el-button>
              <el-button type="primary" plain :icon="Link" @click="openSource">
                打开原站
              </el-button>
            </div>

            <el-descriptions :column="1" border size="small" class="meta-table">
              <el-descriptions-item label="GID">{{ gallery.gid }}</el-descriptions-item>
              <el-descriptions-item label="页数">{{ gallery.filecount }} P</el-descriptions-item>
              <el-descriptions-item label="大小">{{ formatSize(gallery.filesize) }}</el-descriptions-item>
              <el-descriptions-item label="上传者">
                <el-tag size="small" effect="plain">{{ gallery.uploader }}</el-tag>
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </el-col>

        <el-col :span="18" :xs="24" :sm="16" :md="18">
          <div class="right-panel">
            <div class="title-section">
              <h1 class="jpn-title">{{ gallery.title_jpn || gallery.title }}</h1>
              <h2 class="eng-title" v-if="gallery.title_jpn">{{ gallery.title }}</h2>
              <div class="category-badge">
                <el-tag effect="dark" :color="getCategoryColor(gallery.category)" style="border: none;">
                  {{ gallery.category }}
                </el-tag>
              </div>
            </div>

            <el-divider content-position="left">标签</el-divider>
            <div class="tags-container">
              <div v-if="Object.keys(groupedTags).length > 0">
                <div v-for="(tags, ns) in groupedTags" :key="ns" class="tag-group">
                  <div class="tag-namespace">{{ ns }}</div>
                  <div class="tag-list">
                    <el-tag v-for="tag in tags" :key="tag" class="tag-item" :type="getTagType(ns)" effect="light" @click="handleTagClick(ns, tag)">
                      {{ tag }}
                    </el-tag>
                  </div>
                </div>
              </div>
              <el-empty v-else description="暂无标签" :image-size="60" />
            </div>

            <el-divider content-position="left">评论 ({{ comments.length }})</el-divider>
            <div class="comments-section" v-loading="loadingComments">
              <div v-if="comments.length > 0" class="comment-list">
                <div v-for="(comment, idx) in comments" :key="idx" class="comment-item">
                  <div class="comment-header">
                    <span class="comment-author">{{ comment.author }}</span>
                    <span class="comment-time">{{ comment.time }}</span>
                    <el-tag size="small" type="info" class="comment-score">{{ comment.score }}</el-tag>
                  </div>
                  <div class="comment-content" v-html="comment.content"></div>
                </div>
              </div>
              <el-empty v-else description="暂无评论" :image-size="60" />
            </div>

          </div>
        </el-col>
      </el-row>

      <el-divider content-position="left">
        <span style="font-size: 16px; font-weight: bold;">预览 ({{ thumbnails.length }})</span>
      </el-divider>

      <div class="preview-section" v-loading="loadingThumbs">
        <div v-if="thumbnails.length > 0" class="thumb-grid">
          <div v-for="(thumb, index) in thumbnails" :key="index" class="thumb-card" @click="startReading(index)">
            <div class="thumb-wrapper">
              <div
                  v-if="thumb.thumbStyle && (thumb.thumbStyle.includes('margin') || thumb.thumbStyle.includes('background'))"
                  class="sprite-thumb"
                  :style="formatSpriteStyle(thumb.thumbUrl, thumb.thumbStyle)"
              ></div>
              <img
                  v-else
                  :src="thumb.thumbUrl"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                  class="real-thumb"
              />
            </div>
            <div class="thumb-idx">{{ index + 1 }}</div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Monitor, Link, Sunny, Moon } from '@element-plus/icons-vue'
import { useGalleryStore } from '../store/galleryStore'
import { storeToRefs } from 'pinia'
import { fetchGalleryPages, fetchReadingProgress } from '../api/reader'
import { fetchFavoriteStatus, removeFavorite, saveFavorite } from '../api/gallery'
import axios from 'axios'
import type { Gallery } from '../types/gallery'

const route = useRoute()
const router = useRouter()
const store = useGalleryStore()
const { currentGallery, isDark } = storeToRefs(store)
const { toggleTheme, setCurrentGallery, updateGalleryFavorite } = store
const gallery = computed(() => currentGallery.value)

// 状态
const thumbnails = ref<any[]>([])
const comments = ref<any[]>([])
const loadingThumbs = ref(false)
const loadingComments = ref(false)
const readingPageIndex = ref(0)
const isFavorite = ref(false)
const favoriteLoading = ref(false)

// [修复 1] 补充 formatSpriteStyle 函数
const formatSpriteStyle = (url: string, rawStyle: string) => {
  return rawStyle + `; background-image: url(${url}) !important; position: relative;`
}

// 加载数据
const loadData = async () => {
  if (!gallery.value) return

  // 1. 加载略缩图
  loadingThumbs.value = true
  try {
    const res = await fetchGalleryPages(gallery.value.gid, gallery.value.token, 0)
    if (Array.isArray(res.data)) thumbnails.value = res.data
  } catch (e) { console.error(e) }
  finally { loadingThumbs.value = false }

  // 2. 加载评论
  loadingComments.value = true
  try {
    const res = await axios.get(`/api/reader/comments`, {
      params: { gid: gallery.value.gid, token: gallery.value.token }
    })
    // [修复 2] 后端移除了 Result 包装，直接返回数组，所以这里直接取 res.data
    if (Array.isArray(res.data)) {
      comments.value = res.data
    }
  } catch (e) { console.error(e) }
  finally { loadingComments.value = false }

  // 3. 读取阅读进度，用于“开始阅读”按钮显示
  try {
    const res = await fetchReadingProgress(gallery.value.gid)
    const page = Number(res.data?.pageIndex ?? 0)
    readingPageIndex.value = Number.isInteger(page) && page >= 0 ? page : 0
  } catch (e) {
    console.error(e)
    readingPageIndex.value = 0
  }

  // 4. 读取收藏状态
  try {
    const status = await fetchFavoriteStatus(gallery.value.gid)
    isFavorite.value = Boolean(status.favorite)
  } catch (e) {
    console.error(e)
    isFavorite.value = false
  }
}

onMounted(() => {
  initDetailPage()
})

const initDetailPage = async () => {
  if (!gallery.value) {
    const gid = Number(route.params.gid)
    const token = route.params.token as string

    try {
      const res = await axios.get<Gallery>(`/api/gallery/${gid}/${token}`)
      if (res.data) {
        setCurrentGallery(res.data)
      }
    } catch (e) {
      console.error(e)
    }
  }

  if (gallery.value) {
    await loadData()
  }
}

// 工具函数
const isSafeMode = import.meta.env.VITE_SAFE_MODE === 'true'
const coverSrc = computed(() => gallery.value ? (isSafeMode ? '...' : gallery.value.thumb) : '')
const totalPageCount = computed(() => Number(gallery.value?.filecount ?? 0))
const startReadingLabel = computed(() => {
  const current = readingPageIndex.value + 1
  const total = totalPageCount.value
  if (!total || Number.isNaN(total)) return '开始阅读'
  return `开始阅读 (${current}/${total})`
})
const goBack = () => router.back()
// 跳转阅读器，带上 query index (需要 ReaderView 支持，暂时保留基本跳转)
const startReading = async (index: number) => {
  if (!gallery.value) return

  let targetPage = Math.max(index, 0)
  // “开始阅读”按钮（index=0）时，优先恢复上次进度。
  if (index === 0) {
    if (readingPageIndex.value > 0) {
      targetPage = readingPageIndex.value
    }
  }

  router.push({
    path: `/read/${gallery.value.gid}/${gallery.value.token}`,
    query: { page: String(targetPage) }
  })
}
const toggleFavorite = async () => {
  if (!gallery.value || favoriteLoading.value) return
  favoriteLoading.value = true
  try {
    if (isFavorite.value) {
      const status = await removeFavorite(gallery.value.gid)
      isFavorite.value = Boolean(status.favorite)
      updateGalleryFavorite(gallery.value.gid, isFavorite.value)
    } else {
      const status = await saveFavorite(gallery.value.gid, gallery.value.token)
      isFavorite.value = Boolean(status.favorite)
      updateGalleryFavorite(gallery.value.gid, isFavorite.value)
    }
  } catch (e) {
    console.error(e)
  } finally {
    favoriteLoading.value = false
  }
}
const openSource = () => window.open(`https://e-hentai.org/g/${gallery.value?.gid}/${gallery.value?.token}`, '_blank')
const formatSize = (b?: number) => b ? (b/1024/1024).toFixed(2)+' MB' : '0'

const groupedTags = computed(() => {
  if (!gallery.value?.tags) return {}
  const groups: Record<string, string[]> = {}
  gallery.value.tags.forEach(t => {
    const [rawNs, rawVal] = t.includes(':') ? t.split(':', 2) : ['misc', t]
    const ns = rawNs || 'misc'
    const val = rawVal || t
    if (!groups[ns]) groups[ns] = []
    groups[ns].push(val)
  })
  return groups
})
const getCategoryColor = (cat?: string) => {
  const map: Record<string, string> = {
    'Doujinshi': '#9E2720', 'Manga': '#DB6C24', 'Artist CG': '#D38F1D', 'Game CG': '#00743F',
    'Western': '#4B6B22', 'Non-H': '#0083C1', 'Image Set': '#325CA2', 'Cosplay': '#6A3276',
    'Asian Porn': '#9A4D94', 'Misc': '#777777'
  }
  return cat ? (map[cat] || '#777') : '#777'
}
const getTagType = (ns: string) => ns === 'female' ? 'danger' : (ns === 'male' ? 'primary' : 'info')
const handleTagClick = (_ns: string, _tag: string) => {}

</script>

<style scoped>
/* 滚动修复：确保自身可以滚动，不受父级 hidden 影响 */
.detail-page {
  height: 100vh;
  overflow-y: auto;
  background-color: var(--el-bg-color);
  color: var(--el-text-color-primary);
  display: flex;
  flex-direction: column;
}

.page-header { padding: 16px 24px; background: var(--el-bg-color-overlay); border-bottom: 1px solid var(--el-border-color); flex-shrink: 0; }
.content-container { max-width: 1400px; margin: 0 auto; padding: 24px; width: 100%; box-sizing: border-box; }

.left-panel { display: flex; flex-direction: column; gap: 20px; }
.cover-wrapper { position: relative; border-radius: 8px; overflow: hidden; box-shadow: 0 8px 16px rgba(0,0,0,0.3); }
.cover-img { width: 100%; display: block; }
.rating-bar { position: absolute; bottom: 0; width: 100%; background: rgba(0,0,0,0.8); padding: 5px; text-align: center; }
.rating-text { color: orange; font-weight: bold; margin-left: 5px; }
.action-buttons { display: flex; flex-direction: column; gap: 10px; }
.read-btn { font-weight: bold; letter-spacing: 2px; }

.right-panel { display: flex; flex-direction: column; gap: 20px; }
.jpn-title { font-size: 22px; margin: 0 0 10px 0; }
.eng-title { font-size: 14px; color: var(--el-text-color-secondary); margin: 0 0 10px 0; }

.tags-container { background: var(--el-bg-color-overlay); padding: 15px; border-radius: 8px; border: 1px solid var(--el-border-color-lighter); }
.tag-group { margin-bottom: 10px; display: flex; }
.tag-namespace { width: 80px; font-weight: bold; color: var(--el-text-color-regular); }
.tag-list { flex: 1; display: flex; flex-wrap: wrap; gap: 8px; }
.tag-item { cursor: pointer; }

/* 评论区样式 */
.comments-section { background: var(--el-bg-color-overlay); padding: 20px; border-radius: 8px; }
.comment-item { border-bottom: 1px solid var(--el-border-color-lighter); padding: 12px 0; }
.comment-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 13px; }
.comment-author { font-weight: bold; color: var(--el-color-primary); }
.comment-time { color: var(--el-text-color-secondary); }
.comment-content { font-size: 14px; line-height: 1.6; word-break: break-word; }
/* EH 评论引用样式适配 */
.comment-content :deep(.c4) { background: var(--el-fill-color-dark); padding: 5px; border-left: 3px solid var(--el-color-primary); font-size: 12px; margin-bottom: 5px; opacity: 0.8; }

/* === 略缩图网格优化 === */
.preview-section {
  min-height: 200px;
}

.thumb-grid {
  display: grid;
  /* 修改：将最小宽度改为 100px，完美贴合 EH 缩略图尺寸，减少白边 */
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 12px;
}

.thumb-card {
  display: flex;
  flex-direction: column;
  cursor: pointer;
  transition: transform 0.2s;
}

.thumb-card:hover {
  transform: translateY(-4px);
}

.thumb-wrapper {
  width: 100%;
  aspect-ratio: 2/3;
  /* 修改：背景改为跟随主题的浅灰色，而不是纯黑，视觉更融合 */
  background-color: var(--el-fill-color-light);
  border-radius: 4px;
  overflow: hidden;
  /* border: 1px solid var(--el-border-color); 可以去掉边框更干净 */
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

.real-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover; /* 确保普通图片填满 */
  display: block;
}

/* 兼容雪碧图容器 */
.sprite-thumb {
  /* 关键：因为 EH 雪碧图是固定像素(如100px)，这里适度放大 10% 让其视觉更饱满 */
  transform: scale(1.1);
  transform-origin: center;
}

.thumb-idx {
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
}
</style>
