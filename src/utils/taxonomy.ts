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

export function categoryId(category: string): string {
  return `category-${category}`
}

export function categoryHref(category: string): string {
  return `/tags#${encodeURIComponent(categoryId(category))}`
}

export function tagLabel(tag: string): string {
  return tag === 'Deep Learing' ? 'Deep Learning' : tag
}

export function tagHref(tag: string): string {
  return `/tags/${encodeURIComponent(tag)}`
}

export function groupByCategory<T extends CategorizedEntry>(entries: T[]) {
  const groups = new Map<string, T[]>()
  for (const entry of entries) {
    const category = getCategory(entry)
    const group = groups.get(category) ?? []
    group.push(entry)
    groups.set(category, group)
  }
  return Array.from(groups, ([name, posts]) => ({
    name,
    posts,
    tags: Array.from(new Set(posts.flatMap((post) => post.data.tags)))
      .filter(
        (tag) =>
          !(
            name === '深度学习' &&
            ['deep learning', 'deep learing', '深度学习'].includes(tag.trim().toLowerCase())
          )
      )
      .map((tag) => ({
        name: tag,
        count: posts.filter((post) => post.data.tags.includes(tag)).length
      }))
  })).sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name, 'zh-CN'))
}
