import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type NetworkInfo } from '../api/client'
import FolderPicker from '../components/FolderPicker'

interface Props {
  /** 首次配置向导模式：隐藏"返回"按钮，保存后跳首页 */
  isSetup?: boolean
}

export default function Settings({ isSetup = false }: Props) {
  const navigate = useNavigate()
  const [libraryPath, setLibraryPath] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'ok' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [showPicker, setShowPicker] = useState(false)
  const [network, setNetwork] = useState<NetworkInfo | null>(null)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    api.getConfig().then(cfg => {
      if (cfg.libraryPath) setLibraryPath(cfg.libraryPath)
    }).catch(() => {})

    api.getNetwork().then(setNetwork).catch(() => {})
  }, [])

  const handleSave = async () => {
    if (!libraryPath.trim()) {
      setStatus('error')
      setMessage('请选择或输入漫画文件夹路径')
      return
    }
    setStatus('saving')
    setMessage('')
    try {
      const result = await api.saveConfig(libraryPath.trim())
      setStatus('ok')
      setMessage(`配置成功，共扫描到 ${result.count} 部漫画`)
      if (isSetup) {
        setTimeout(() => navigate('/'), 1200)
      }
    } catch (e: unknown) {
      setStatus('error')
      setMessage(e instanceof Error ? e.message : '保存失败')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(text)
      setTimeout(() => setCopied(''), 2000)
    })
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {!isSetup && (
        <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-gray-400 hover:text-white transition-colors">
            ← 返回
          </button>
          <h1 className="text-base font-bold text-white">设置</h1>
        </header>
      )}

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-4">
          {isSetup && (
            <div className="text-center mb-8">
              <div className="text-5xl mb-4">📚</div>
              <h1 className="text-2xl font-bold text-white mb-2">欢迎使用漫画阅读器</h1>
              <p className="text-gray-400">请先选择你的漫画文件夹</p>
            </div>
          )}

          {/* 库路径配置 */}
          <div className="bg-gray-900 rounded-xl p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                漫画文件夹路径
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={libraryPath}
                  onChange={e => { setLibraryPath(e.target.value); setStatus('idle') }}
                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                  placeholder="点击右侧按钮选择文件夹..."
                  className="flex-1 min-w-0 bg-gray-800 text-gray-100 rounded-lg px-4 py-3 text-sm
                    outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-500 font-mono"
                />
                <button
                  onClick={() => setShowPicker(true)}
                  className="shrink-0 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm
                    px-3 py-3 rounded-lg transition-colors whitespace-nowrap"
                >
                  📂 浏览
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                结构：漫画名文件夹 / 章节文件夹 / 图片
              </p>
            </div>

            {status === 'ok' && (
              <div className="bg-green-900/40 border border-green-700 text-green-300 rounded-lg px-4 py-3 text-sm">
                ✓ {message}
              </div>
            )}
            {status === 'error' && (
              <div className="bg-red-900/40 border border-red-700 text-red-300 rounded-lg px-4 py-3 text-sm">
                ✕ {message}
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={status === 'saving'}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50
                text-white font-medium py-3 rounded-lg transition-colors"
            >
              {status === 'saving' ? '扫描中...' : isSetup ? '开始使用' : '保存并重新扫描'}
            </button>
          </div>

          {/* 局域网访问 - 仅设置页显示 */}
          {!isSetup && (
            <div className="bg-gray-900 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-base">📡</span>
                <h2 className="text-sm font-medium text-gray-200">局域网访问</h2>
              </div>

              {!network || network.urls.length === 0 ? (
                <p className="text-xs text-gray-500">未检测到局域网地址，请确认已连接 WiFi</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 mb-3">
                    同一 WiFi 下的手机、平板可用以下地址访问：
                  </p>
                  {network.urls.map(url => (
                    <div
                      key={url}
                      className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2.5"
                    >
                      <span className="flex-1 text-sm font-mono text-blue-300 truncate">{url}</span>
                      <button
                        onClick={() => copyToClipboard(url)}
                        className="shrink-0 text-xs text-gray-400 hover:text-white transition-colors px-2 py-1
                          bg-gray-700 hover:bg-gray-600 rounded"
                      >
                        {copied === url ? '已复制 ✓' : '复制'}
                      </button>
                    </div>
                  ))}
                  <p className="text-xs text-gray-600 mt-2">
                    如果无法访问，请检查 Windows 防火墙是否允许端口 {network.port}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 目录结构示例 */}
          <div className="bg-gray-900 rounded-xl p-4">
            <p className="text-xs text-gray-500 font-medium mb-2">目录结构示例</p>
            <pre className="text-xs text-gray-400 font-mono leading-5">{`D:\\漫画\\
  海贼王\\
    第001话\\  ← 章节文件夹
      001.jpg
      002.jpg
    第002话\\
      001.jpg
  鬼灭之刃\\
    ...`}</pre>
          </div>
        </div>
      </div>

      {showPicker && (
        <FolderPicker
          initialPath={libraryPath}
          onConfirm={path => {
            setLibraryPath(path)
            setStatus('idle')
            setShowPicker(false)
          }}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  )
}
