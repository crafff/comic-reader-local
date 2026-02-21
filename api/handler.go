package api

import (
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"

	"comic-reader/internal/config"
	"comic-reader/internal/db"
	"comic-reader/internal/library"

	"github.com/gin-gonic/gin"
)

func Register(r *gin.Engine, lib *library.Library, database *db.DB) {
	v1 := r.Group("/api")

	// 漫画库
	v1.GET("/comics", func(c *gin.Context) {
		comics := lib.GetComics()
		if comics == nil {
			comics = []library.Comic{}
		}
		c.JSON(http.StatusOK, comics)
	})

	v1.GET("/comics/:id", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		comic, ok := lib.GetComic(id)
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "漫画不存在"})
			return
		}
		c.JSON(http.StatusOK, comic)
	})

	v1.GET("/comics/:id/chapters/:index", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		idx, err := strconv.Atoi(c.Param("index"))
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "章节索引无效"})
			return
		}
		ch, ok := lib.GetChapter(id, idx)
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "章节不存在"})
			return
		}
		c.JSON(http.StatusOK, ch)
	})

	// 图片代理（带安全校验）
	v1.GET("/image", func(c *gin.Context) {
		comicID := c.Query("comic")
		chapter := c.Query("chapter")
		filename := c.Query("file")

		if comicID == "" || chapter == "" || filename == "" {
			c.Status(http.StatusBadRequest)
			return
		}

		imgPath, ok := lib.ImagePath(comicID, chapter, filename)
		if !ok {
			c.Status(http.StatusNotFound)
			return
		}

		c.Header("Cache-Control", "public, max-age=86400")
		c.File(imgPath)
	})

	// 封面图（取第一章第一页）
	v1.GET("/comics/:id/cover", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		comic, ok := lib.GetComic(id)
		if !ok || comic.CoverPath == "" {
			c.Status(http.StatusNotFound)
			return
		}
		c.Header("Cache-Control", "public, max-age=86400")
		c.File(comic.CoverPath)
	})

	// 重新扫描库
	v1.POST("/scan", func(c *gin.Context) {
		if err := lib.Scan(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"count": len(lib.GetComics())})
	})

	// 阅读进度
	v1.GET("/progress/:id", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		p, err := database.GetProgress(id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if p == nil {
			c.JSON(http.StatusOK, gin.H{"comicId": id, "chapterIdx": 0, "pageIdx": 0})
			return
		}
		c.JSON(http.StatusOK, p)
	})

	v1.POST("/progress", func(c *gin.Context) {
		var body struct {
			ComicID    string `json:"comicId" binding:"required"`
			ChapterIdx int    `json:"chapterIdx"`
			PageIdx    int    `json:"pageIdx"`
		}
		if err := c.ShouldBindJSON(&body); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		if err := database.SaveProgress(body.ComicID, body.ChapterIdx, body.PageIdx); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		c.Status(http.StatusNoContent)
	})

	// 最近阅读（首页用）
	v1.GET("/recent", func(c *gin.Context) {
		list, err := database.GetAllProgress()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if list == nil {
			list = []db.Progress{}
		}
		c.JSON(http.StatusOK, list)
	})

	// 收藏
	v1.GET("/favorites", func(c *gin.Context) {
		ids, err := database.GetFavorites()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if ids == nil {
			ids = []string{}
		}
		c.JSON(http.StatusOK, ids)
	})

	v1.PUT("/favorites/:id", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		if err := database.AddFavorite(id); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		c.Status(http.StatusNoContent)
	})

	v1.DELETE("/favorites/:id", func(c *gin.Context) {
		id := decodeID(c.Param("id"))
		if err := database.RemoveFavorite(id); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		c.Status(http.StatusNoContent)
	})

	// 配置管理
	v1.GET("/config", func(c *gin.Context) {
		cfg := config.Get()
		c.JSON(http.StatusOK, gin.H{
			"libraryPath": cfg.LibraryPath,
			"port":        cfg.Port,
			"configured":  cfg.LibraryPath != "",
		})
	})

	v1.POST("/config", func(c *gin.Context) {
		var body struct {
			LibraryPath string `json:"libraryPath" binding:"required"`
		}
		if err := c.ShouldBindJSON(&body); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		cfg := config.Get()
		cfg.LibraryPath = body.LibraryPath
		if err := config.Save(cfg); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "保存配置失败: " + err.Error()})
			return
		}
		// 切换库路径并重新扫描
		if err := lib.SetRoot(body.LibraryPath); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "扫描目录失败: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"count": len(lib.GetComics())})
	})

	// 目录浏览（用于前端文件夹选择器）
	v1.GET("/browse", func(c *gin.Context) {
		path := c.Query("path")

		// 空路径：Windows 返回所有磁盘，其他平台返回根目录
		if path == "" {
			if runtime.GOOS == "windows" {
				c.JSON(http.StatusOK, gin.H{
					"path":   "",
					"parent": "",
					"drives": listWindowsDrives(),
					"dirs":   []string{},
				})
				return
			}
			path = "/"
		}

		// 规范化并校验路径
		path = filepath.Clean(path)
		entries, err := os.ReadDir(path)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		var dirs []string
		for _, e := range entries {
			if !e.IsDir() {
				continue
			}
			// 跳过隐藏目录（以 . 开头）
			if len(e.Name()) > 0 && e.Name()[0] == '.' {
				continue
			}
			dirs = append(dirs, e.Name())
		}

		parent := filepath.Dir(path)
		if parent == path {
			// 已到达根目录
			if runtime.GOOS == "windows" {
				parent = "" // 回到磁盘列表
			} else {
				parent = ""
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"path":   path,
			"parent": parent,
			"dirs":   dirs,
		})
	})

	// 局域网访问信息
	v1.GET("/network", func(c *gin.Context) {
		cfg := config.Get()
		ips := GetLocalIPs()
		var urls []string
		for _, ip := range ips {
			urls = append(urls, "http://"+ip+":"+cfg.Port)
		}
		c.JSON(http.StatusOK, gin.H{
			"port": cfg.Port,
			"ips":  ips,
			"urls": urls,
		})
	})
}

// GetLocalIPs 返回本机所有局域网 IPv4 地址（排除回环）
func GetLocalIPs() []string {
	var ips []string
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return ips
	}
	for _, addr := range addrs {
		if ipNet, ok := addr.(*net.IPNet); ok &&
			!ipNet.IP.IsLoopback() &&
			ipNet.IP.To4() != nil {
			ip := ipNet.IP.String()
			if strings.HasPrefix(ip, "169.254.") {
				continue // 跳过 169.254.x.x 网络地址（APIPA，通常表示没有正确连接网络）
			}
			ips = append(ips, ipNet.IP.String())
		}
	}
	
	outboundIP := getOutboundIP()
	// --- 排序逻辑 ---
    sort.Slice(ips, func(i, j int) bool {
        // 规则 A：出口 IP 永远排在第一位
        if ips[i] == outboundIP { return true }
        if ips[j] == outboundIP { return false }

        // 规则 B：192.168 或 10.x 开头的物理局域网优先级更高
        iScore := getIPScore(ips[i])
        jScore := getIPScore(ips[j])
        return iScore > jScore
    })
	return ips
}

// 辅助函数：根据网段打分
func getIPScore(ip string) int {
    if strings.HasPrefix(ip, "192.168.") || strings.HasPrefix(ip, "10.") {
        return 10
    }
    if strings.HasPrefix(ip, "172.") {
        return 5
    }
    return 0
}

// 辅助函数：通过“模拟拨号”确定主网卡 IP
func getOutboundIP() string {
    // 并不需要真的连通，只是为了让系统选择最佳路径网卡
    conn, err := net.Dial("udp", "8.8.8.8:80")
    if err != nil {
        return ""
    }
    defer conn.Close()
    return conn.LocalAddr().(*net.UDPAddr).IP.String()
}

// listWindowsDrives 检测 Windows 上存在的磁盘（A:\ ~ Z:\）
func listWindowsDrives() []string {
	var drives []string
	for c := 'A'; c <= 'Z'; c++ {
		drive := string(c) + ":\\"
		if _, err := os.Stat(drive); err == nil {
			drives = append(drives, drive)
		}
	}
	return drives
}

func decodeID(id string) string {
	decoded, err := url.PathUnescape(id)
	if err != nil {
		return id
	}
	return decoded
}
