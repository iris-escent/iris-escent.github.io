type CategorizedEntry = {
  collection: string
  data: { category?: string; tags: string[] }
}

// Older posts inherit a category from their tags. Frontmatter `category` takes priority.
const categories = [
  {
    name: '网络安全',
    tags: ['ctf', 'web安全', '网络安全']
  },
  {
    name: '深度学习',
    tags: ['deep learing', 'deep learning', '论文阅读', '医学图像分割']
  },
  {
    name: '工具与环境',
    tags: ['环境配置', 'markdown']
  }
]

export function getCategory(entry: CategorizedEntry): string {
  if (entry.data.category) return entry.data.category
  return (
    categories.find((category) =>
      entry.data.tags.some((tag) => category.tags.includes(tag.toLowerCase()))
    )?.name ?? (entry.collection === 'notes' ? '生活随笔' : '其他记录')
  )
}

export function tagLabel(tag: string): string {
  return tag === 'Deep Learing' ? 'Deep Learning' : tag
}
