/**
 * 画廊元数据接口
 * 严格对应后端的 com.libris.eh_libris.model.entity.Gallery
 */
export interface Gallery {
    // 对应 Java 的 Long，前端统一使用 number
    gid: number;

    // 访问令牌
    token: string;

    // 英文/主标题
    title: string;

    // 日语标题，使用可选符号 ?，因为后端可能为 null
    title_jpn?: string;

    // 分类 (如: Doujinshi, Manga)
    category?: string;

    // 缩略图完整 URL
    thumb?: string;

    // 上传者用户名
    uploader?: string;

    // 发布时间戳 (对应 Java 的 Long)
    // 注意：这里改为 number，因为后端传的是 UNIX 时间戳
    posted?: number;

    // 文件数量 (对应 Java 的 Integer)
    filecount?: number;

    // 总大小，单位字节 (对应 Java 的 Long)
    filesize?: number;

    // 是否被删除
    expunged?: boolean;

    // 评分 (对应 Java 的 Double)
    rating?: number;

    /**
     * 标签列表
     * 对应 Java 中的 @TableField(exist = false) List<String> tags
     * 在查询画廊详情或列表时，我们会让后端把关联表的标签搜出来塞进这个 List
     */
    tags?: string[];

    /**
     * 本地 UI 状态：是否已收藏
     */
    favorite?: boolean;
}
