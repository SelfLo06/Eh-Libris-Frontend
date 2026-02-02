// component/GalleryDetailDialog.vue
<script setup lang="ts">
import { computed } from 'vue'
import { Close, Link, Monitor } from '@element-plus/icons-vue'
import type { Gallery } from '../types/gallery'

// Props
const props = defineProps<{
  modelValue: boolean,
  gallery: Gallery | null
}>()

const emit = defineEmits(['update:modelValue','read'])

// 安全模式图片处理
const isSafeMode = import.meta.env.VITE_SAFE_MODE === 'true'
const coverSrc = computed(() => {
  if (!props.gallery) return ''
  if (isSafeMode) {
    return `https://placehold.co/250x350/333/FFF?text=GID:${props.gallery.gid}`
  }
  return props.gallery.thumb ?? ''
})

// 标题处理
const displayTitle = computed(() => {
  if (!props.gallery) return ''
  return props.gallery.title_jpn || props.gallery.title
})

// 🏷️ 核心逻辑：标签分组解析
const groupedTags = computed(() => {
  if (!props.gallery || !props.gallery.tags || props.gallery.tags.length === 0) {
    return {}
  }

  const groups: Record<string, string[]> = {}

  props.gallery.tags.forEach(tagStr => {
    const parts = tagStr.split(':')
    let ns = 'misc'
    let val = tagStr

    if (parts.length > 1) {
      ns = parts[0] ?? 'misc'
      val = parts.slice(1).join(':')
    }

    if (!groups[ns]) groups[ns] = []
    const bucket = groups[ns]
    if (bucket) bucket.push(val)
  })

  // 排序：常用分类排前面
  const sortOrder = ['language', 'parody', 'character', 'group', 'artist', 'male', 'female', 'mixed']
  const sorted: Record<string, string[]> = {}

  sortOrder.forEach(key => {
    const values = groups[key]
    if (values) sorted[key] = values
  })
  Object.keys(groups).forEach(key => {
    const values = groups[key]
    if (!sorted[key] && values) sorted[key] = values
  })

  return sorted
})

const formatDate = (ts?: number) => ts ? new Date(ts * 1000).toLocaleString() : '-'
const formatSize = (bytes?: number) => bytes ? (bytes / 1024 / 1024).toFixed(2) + ' MB' : '0 MB'

const openSource = () => {
  if (props.gallery) window.open(`https://e-hentai.org/g/${props.gallery.gid}/${props.gallery.token}`, '_blank')
}
</script>

<template>
  <el-dialog
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      class="gallery-detail-dialog"
      fullscreen
      :show-close="false"
      append-to-body
  >
    <template #header="{ close }">
      <div class="dialog-header">
        <span class="header-title" :title="displayTitle">{{ displayTitle }}</span>
        <el-button circle :icon="Close" @click="close" />
      </div>
    </template>

    <div class="detail-container" v-if="gallery">
      <el-row :gutter="30" style="height: 100%">
        <el-col :span="7" class="left-panel">
          <div class="cover-wrapper">
            <img :src="coverSrc" class="detail-cover" />
            <div class="rating-overlay">
              <el-rate :model-value="Number(gallery.rating)" disabled allow-half size="small" />
            </div>
          </div>

          <div class="meta-list">
            <el-descriptions :column="1" border size="small" class="custom-descriptions">
              <el-descriptions-item label="GID">{{ gallery.gid }}</el-descriptions-item>
              <el-descriptions-item label="Token">{{ gallery.token }}</el-descriptions-item>
              <el-descriptions-item label="页数">{{ gallery.filecount }} P</el-descriptions-item>
              <el-descriptions-item label="大小">{{ formatSize(gallery.filesize) }}</el-descriptions-item>
              <el-descriptions-item label="发布">{{ formatDate(gallery.posted) }}</el-descriptions-item>
              <el-descriptions-item label="上传者">{{ gallery.uploader }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="action-buttons">
            <el-button
                type="success"
                :icon="Monitor"
                size="large"
                block
                style="margin-bottom: 12px; font-weight: bold;"
                @click="emit('read', gallery)"
            >
              开始阅读
            </el-button>

            <el-button
                type="primary"
                plain
                :icon="Link"
                @click="openSource"
                block
                style="margin-left: 0;"
            >
              打开原站
            </el-button>
          </div>
        </el-col>

        <el-col :span="17" class="right-panel">
          <el-scrollbar>
            <div class="info-section">
              <h3 class="section-title">画廊信息</h3>
              <p><strong>日文标题：</strong>{{ gallery.title_jpn || '-' }}</p>
              <p><strong>英文标题：</strong>{{ gallery.title }}</p>
              <p><strong>分类：</strong><el-tag effect="dark" type="info">{{ gallery.category }}</el-tag></p>
            </div>

            <div class="tags-section">
              <h3 class="section-title">标签详情</h3>

              <div v-if="Object.keys(groupedTags).length > 0">
                <div v-for="(tags, ns) in groupedTags" :key="ns" class="tag-row">
                  <div class="tag-label">{{ ns }}</div>
                  <div class="tag-list">
                    <el-tag
                        v-for="tag in tags"
                        :key="tag"
                        class="meta-tag"
                        :type="ns === 'female' ? 'danger' : (ns === 'male' ? 'primary' : 'info')"
                        effect="plain"
                    >
                      {{ tag }}
                    </el-tag>
                  </div>
                </div>
              </div>

              <el-empty v-else description="暂无标签数据" >
                <template #default>
                  <div style="text-align: left; font-size: 12px; color: #999; background: #eee; padding: 10px; border-radius: 4px;">
                    <strong>后端返回数据为空，请检查数据库。</strong><br/>
                    Tags Array Length: {{ gallery.tags ? gallery.tags.length : 'undefined' }}<br/>
                    Raw Data: {{ gallery.tags }}
                  </div>
                </template>
              </el-empty>

            </div>
          </el-scrollbar>
        </el-col>
      </el-row>
    </div>
  </el-dialog>
</template>

<style scoped>
/* 全屏弹窗样式调整 */
:deep(.el-dialog.is-fullscreen) {
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  /* 移除圆角 */
  border-radius: 0;
}

:deep(.el-dialog__body) {
  flex: 1;
  padding: 0;
  overflow: hidden; /* 防止双重滚动条 */
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-right: 20px;
}

.header-title {
  font-size: 18px;
  font-weight: bold;
}

.detail-container {
  height: 100%;
  padding: 20px 40px; /* 增加内边距 */
}

/* 左侧面板 */
.left-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}
.cover-wrapper {
  position: relative;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  background: #000;
  max-height: 500px;
  display: flex;
  justify-content: center;
}
.detail-cover {
  width: 100%;
  object-fit: contain;
}
.rating-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0,0,0,0.7);
  padding: 8px;
  text-align: center;
}
.meta-list {
  flex: 1;
}

/* 修复 Descriptions 颜色 */
:deep(.custom-descriptions .el-descriptions__label) {
  background-color: var(--el-fill-color-light) !important;
  color: var(--el-text-color-regular) !important;
  font-weight: bold;
}
:deep(.custom-descriptions .el-descriptions__content) {
  background-color: var(--el-bg-color) !important;
  color: var(--el-text-color-primary) !important;
}

/* 右侧面板 */
.right-panel {
  padding-left: 40px;
  border-left: 1px solid var(--el-border-color);
  height: 100%;
}
.section-title {
  font-size: 18px;
  border-left: 5px solid var(--el-color-primary);
  padding-left: 12px;
  margin-bottom: 20px;
  color: var(--el-text-color-primary);
}
.info-section p {
  margin: 10px 0;
  color: var(--el-text-color-regular);
  font-size: 15px;
}

/* 标签行样式 */
.tag-row {
  display: flex;
  margin-bottom: 16px;
  align-items: flex-start;
  border-bottom: 1px dashed var(--el-border-color-lighter);
  padding-bottom: 10px;
}
.tag-label {
  width: 100px;
  font-weight: bold;
  color: var(--el-text-color-secondary);
  text-transform: capitalize;
  padding-top: 5px;
  font-size: 14px;
}
.tag-list {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* 稍微增加按钮区域的间距 */
.action-buttons {
  margin-top: auto; /* 推到底部 */
  padding-top: 20px;
}
</style>
