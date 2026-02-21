import { useEffect, useRef, useState } from 'react'
import { api, type BrowseResult } from '../api/client'

interface Props {
  onConfirm: (path: string) => void
  onClose: () => void
  initialPath?: string
}

export default function FolderPicker({ onConfirm, onClose, initialPath = '' }: Props) {
  const [result, setResult] = useState<BrowseResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(initialPath)
  const listRef = useRef<HTMLDivElement>(null)

  const navigate = async (path: string) => {
    setLoading(true)
    setError('')
    try {
      const data = await api.browse(path)
      setResult(data)
      setSelected(data.path || path)
      listRef.current?.scrollTo(0, 0)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '无法读取目录')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    navigate(initialPath)
  }, [])

  // 关闭弹窗点击背景
  const handleBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose()
  }

  const isDriveList = result && result.path === '' && result.drives

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={handleBackdrop}
    >
      <div className="bg-gray-900 rounded-xl w-full max-w-lg flex flex-col shadow-2xl max-h-[80vh]">
        {/* 标题栏 */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-700">
          <span className="text-white font-medium flex-1">选择漫画文件夹</span>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
        </div>

        {/* 路径面包屑 */}
        <div className="px-4 py-2 border-b border-gray-800 flex items-center gap-2 min-h-[40px]">
          {!isDriveList && result?.path ? (
            <>
              <button
                onClick={() => navigate(result.parent)}
                className="text-gray-400 hover:text-white text-sm flex items-center gap-1 shrink-0"
              >
                ↑ 上级
              </button>
              <span className="text-gray-400 text-xs">|</span>
              <span className="text-gray-300 text-sm truncate font-mono">{result.path}</span>
            </>
          ) : (
            <span className="text-gray-400 text-sm">我的电脑</span>
          )}
        </div>

        {/* 目录列表 */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 min-h-0">
          {loading ? (
            <div className="text-center text-gray-400 py-8">加载中...</div>
          ) : error ? (
            <div className="text-center text-red-400 py-8 text-sm">{error}</div>
          ) : isDriveList ? (
            // Windows 磁盘列表
            <div className="grid grid-cols-3 gap-2">
              {result.drives!.map(drive => (
                <button
                  key={drive}
                  onClick={() => navigate(drive)}
                  className="flex flex-col items-center justify-center gap-1 p-4
                    bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <span className="text-2xl">💾</span>
                  <span className="text-gray-200 text-sm font-mono">{drive}</span>
                </button>
              ))}
            </div>
          ) : result?.dirs?.length === 0 ? (
            <div className="text-center text-gray-500 py-8 text-sm">此文件夹内没有子文件夹</div>
          ) : (
            // 文件夹列表
            <div className="space-y-0.5">
              {result?.dirs?.map(dir => {
                const fullPath = result.path
                  ? result.path.replace(/[\\/]+$/, '') + (result.path.includes('\\') ? '\\' : '/') + dir
                  : dir

                return (
                  <div
                    key={dir}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors
                      ${selected === fullPath
                        ? 'bg-blue-600 text-white'
                        : 'hover:bg-gray-800 text-gray-300'
                      }`}
                    onClick={() => setSelected(fullPath)}
                    onDoubleClick={() => navigate(fullPath)}
                  >
                    <span className="text-base shrink-0">📁</span>
                    <span className="text-sm truncate">{dir}</span>
                    <button
                      onClick={e => { e.stopPropagation(); navigate(fullPath) }}
                      className={`ml-auto shrink-0 text-xs px-2 py-0.5 rounded transition-colors
                        ${selected === fullPath
                          ? 'text-blue-200 hover:text-white'
                          : 'text-gray-500 hover:text-gray-300'
                        }`}
                      title="进入此文件夹"
                    >
                      打开 →
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* 底部：当前选中路径 + 确认按钮 */}
        <div className="border-t border-gray-700 px-4 py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-500 mb-0.5">已选择</p>
            <p className="text-sm text-gray-200 font-mono truncate">
              {selected || '（未选择）'}
            </p>
          </div>
          <button
            onClick={() => selected && onConfirm(selected)}
            disabled={!selected}
            className="shrink-0 bg-blue-600 hover:bg-blue-500 disabled:opacity-40
              text-white text-sm px-4 py-2 rounded-lg transition-colors"
          >
            选择此文件夹
          </button>
        </div>
      </div>
    </div>
  )
}
