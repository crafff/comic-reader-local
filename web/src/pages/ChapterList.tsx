import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Comic, Progress } from '../types'

export default function ChapterList() {
  const { comicId } = useParams<{ comicId: string }>()
  const navigate = useNavigate()
  const id = decodeURIComponent(comicId!)

  const [comic, setComic] = useState<Comic | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [isFav, setIsFav] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.getComic(id),
      api.getProgress(id),
      api.getFavorites(),
    ]).then(([c, p, favs]) => {
      setComic(c)
      setProgress(p)
      setIsFav(favs.includes(id))
    }).finally(() => setLoading(false))
  }, [id])

  const toggleFav = async () => {
    if (isFav) {
      await api.removeFavorite(id)
      setIsFav(false)
    } else {
      await api.addFavorite(id)
      setIsFav(true)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen text-gray-400">加载中...</div>
  }
  if (!comic) {
    return <div className="flex items-center justify-center h-screen text-red-400">漫画未找到</div>
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="sticky top-0 z-10 bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate('/')} className="text-gray-400 hover:text-white transition-colors px-1">
          ← 返回
        </button>
        <h1 className="flex-1 text-base font-bold text-white truncate">{comic.title}</h1>
        <button
          onClick={toggleFav}
          className={`text-xl transition-colors ${isFav ? 'text-yellow-400' : 'text-gray-500 hover:text-yellow-400'}`}
        >
          {isFav ? '★' : '☆'}
        </button>
      </header>

      {/* 信息栏 */}
      <div className="flex items-start gap-4 p-4 bg-gray-900 border-b border-gray-800">
        <img
          src={api.coverUrl(id)}
          alt={comic.title}
          className="w-20 aspect-[2/3] object-cover rounded"
          onError={e => ((e.target as HTMLImageElement).style.display = 'none')}
        />
        <div>
          <p className="text-gray-300 text-sm">{comic.chapterCount} 章节</p>
          {progress && (
            <p className="text-blue-400 text-sm mt-1">
              上次读至：第 {progress.chapterIdx + 1} 章 · 第 {progress.pageIdx + 1} 页
            </p>
          )}
          {progress && (
            <button
              onClick={() => navigate(`/comic/${comicId}/chapter/${progress.chapterIdx}?page=${progress.pageIdx}`)}
              className="mt-2 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-1 rounded transition-colors"
            >
              继续阅读
            </button>
          )}
        </div>
      </div>

      {/* 章节列表 */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {comic.chapters?.map(ch => {
          const isCurrent = progress?.chapterIdx === ch.index
          return (
            <Link
              key={ch.index}
              to={`/comic/${comicId}/chapter/${ch.index}`}
              className={`px-3 py-2 rounded text-sm text-center transition-colors truncate
                ${isCurrent
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              title={ch.name}
            >
              {ch.name}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
