//go:build dev

package main

import (
	"github.com/gin-gonic/gin"
)

// 开发模式：前端由 Vite dev server (localhost:5173) 提供，后端不嵌入静态文件
func serveFrontend(_ *gin.Engine) {}
