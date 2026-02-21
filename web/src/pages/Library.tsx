import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Comic, Progress } from '../types'

export default function Library() {
  const [comics, setComics] = useState<Comic[]>([])
  const [recent, setRecent] = useState<Record<string, Progress>>({})
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([api.getComics(), api.getRecent(), api.getFavorites()])
      .then(([comicList, recentList, favList]) => {
        setComics(comicList)
        const recentMap: Record<string, Progress> = {}
        recentList.forEach(p => (recentMap[p.comicId] = p))
        setRecent(recentMap)
        setFavorites(new Set(favList))
      })
      .finally(() => setLoading(false))
  }, [])

  const handleScan = async () => {
    setScanning(true)
    await api.scan()
    const comicList = await api.getComics()
    setComics(comicList)
    setScanning(false)
  }

  const toggleFav = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (favorites.has(id)) {
      await api.removeFavorite(id)
      setFavorites(prev => { const s = new Set(prev); s.delete(id); return s })
    } else {
      await api.addFavorite(id)
      setFavorites(prev => new Set(prev).add(id))
    }
  }

  const handleComicClick = (comic: Comic) => {
    const p = recent[comic.id]
    if (p) {
      navigate(`/comic/${encodeURIComponent(comic.id)}/chapter/${p.chapterIdx}?page=${p.pageIdx}`)
    } else {
      navigate(`/comic/${encodeURIComponent(comic.id)}`)
    }
  }

  const filtered = comics.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-gray-950">
      {/* 顶栏 */}
      <header className="sticky top-0 z-10 bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <h1 className="text-lg font-bold text-white">漫画库</h1>
        <input
          type="text" placeholder="搜索漫画..."
          value={search} onChange={e => setSearch(e.target.value)}
          className="flex-1 bg-gray-800 text-gray-100 rounded px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={handleScan} disabled={scanning}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded transition-colors"
        >
          {scanning ? '扫描中...' : '刷新'}
        </button>
        <Link
          to="/settings"
          className="text-gray-400 hover:text-white text-xl leading-none transition-colors"
          title="设置"
        >
          ⚙
        </Link>
      </header>

      <main className="p-4">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-gray-400">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400 gap-2">
            <p>没有找到漫画</p>
            <p className="text-sm">请确认漫画库路径正确，然后点击"刷新"</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {filtered.map(comic => (
              <ComicCard
                key={comic.id}
                comic={comic}
                isFav={favorites.has(comic.id)}
                progress={recent[comic.id]}
                onClick={() => handleComicClick(comic)}
                onFavClick={e => toggleFav(e, comic.id)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function ComicCard({ comic, isFav, progress, onClick, onFavClick }: {
  comic: Comic
  isFav: boolean
  progress?: Progress
  onClick: () => void
  onFavClick: (e: React.MouseEvent) => void
}) {
  const [imgError, setImgError] = useState(false)
  const pct = progress
    ? Math.round((progress.chapterIdx / Math.max(comic.chapterCount - 1, 1)) * 100)
    : 0

  return (
    <div
      onClick={onClick}
      className="cursor-pointer group relative rounded-lg overflow-hidden bg-gray-800 hover:ring-2 hover:ring-blue-500 transition-all"
    >
      {/* 封面 */}
      <div className="aspect-[2/3] bg-gray-700 overflow-hidden">
        {!imgError ? (
          <img
            src={api.coverUrl(comic.id)}
            alt={comic.title}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs p-2 text-center">
            {comic.title}
          </div>
        )}
      </div>

      {/* 进度条 */}
      {progress && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-600">
          <div className="h-full bg-blue-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}

      {/* 收藏按钮 */}
      <button
        onClick={onFavClick}
        className="absolute top-1 right-1 p-1 rounded bg-black/50 text-yellow-400 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {isFav ? '★' : '☆'}
      </button>

      {/* 章节数 */}
      <div className="absolute top-1 left-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
        {comic.chapterCount}章
      </div>

      {/* 标题 */}
      <div className="p-2">
        <p className="text-xs text-gray-200 truncate" title={comic.title}>{comic.title}</p>
        {progress && (
          <p className="text-xs text-gray-400 mt-0.5">
            第{progress.chapterIdx + 1}章 · 第{progress.pageIdx + 1}页
          </p>
        )}
      </div>
    </div>
  )
}
