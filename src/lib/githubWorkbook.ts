import { GITHUB_API_URL, GITHUB_REPOSITORY } from '@/config'

interface RepositoryInfo {
  size?: number
  default_branch?: string
}

interface TreeEntry {
  path?: string
  type?: string
}

export async function findGithubWorkbookUrl(): Promise<string | null> {
  const repositoryResponse = await fetch(GITHUB_API_URL, {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!repositoryResponse.ok) throw new Error('GitHub repository information is unavailable.')
  const repository = await repositoryResponse.json() as RepositoryInfo
  if (repository.size === 0) return null

  const branch = repository.default_branch || 'main'
  const treeResponse = await fetch(`${GITHUB_API_URL}/git/trees/${encodeURIComponent(branch)}?recursive=1`, {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!treeResponse.ok) throw new Error('GitHub repository files are unavailable.')
  const tree = await treeResponse.json() as { tree?: TreeEntry[] }
  const candidates = (tree.tree ?? [])
    .filter((entry) => entry.type === 'blob' && entry.path && /(^|\/)data\.xlsx$/i.test(entry.path))
    .map((entry) => entry.path!)
    .sort((a, b) => workbookPriority(a) - workbookPriority(b) || a.length - b.length)

  const path = candidates[0]
  if (!path) return null
  const encodedPath = path.split('/').map(encodeURIComponent).join('/')
  return `https://raw.githubusercontent.com/${GITHUB_REPOSITORY}/${encodeURIComponent(branch)}/${encodedPath}`
}

function workbookPriority(path: string): number {
  const normalized = path.toLowerCase()
  if (normalized === 'data.xlsx') return 0
  if (normalized === 'public/data.xlsx') return 1
  return 2
}
