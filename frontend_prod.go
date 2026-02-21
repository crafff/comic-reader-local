//go:build !dev

package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

//go:embed web/dist
var webDist embed.FS

func serveFrontend(r *gin.Engine) {
	distFS, err := fs.Sub(webDist, "web/dist")
	if err != nil {
		log.Fatalf("加载前端资源失败: %v", err)
	}
	r.NoRoute(func(c *gin.Context) {
		path := c.Request.URL.Path
		if len(path) >= 4 && path[:4] == "/api" {
			c.Status(http.StatusNotFound)
			return
		}
		http.FileServer(http.FS(distFS)).ServeHTTP(c.Writer, c.Request)
	})
}
