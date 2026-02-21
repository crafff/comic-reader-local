package main

import (
	"flag"
	"log"

	"comic-reader/api"
	"comic-reader/internal/config"
	"comic-reader/internal/db"
	"comic-reader/internal/library"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	flagLibrary := flag.String("library", "", "漫画库根目录路径（可选，优先级高于 config.json）")
	flagPort := flag.String("port", "", "监听端口（默认 8080）")
	flag.Parse()

	// 读取持久化配置，命令行参数优先级更高
	cfg := config.Load()
	if *flagLibrary != "" {
		cfg.LibraryPath = *flagLibrary
	}
	if *flagPort != "" {
		cfg.Port = *flagPort
	}
	if cfg.Port == "" {
		cfg.Port = "8080"
	}

	database, err := db.New("comic-reader.db")
	if err != nil {
		log.Fatalf("初始化数据库失败: %v", err)
	}
	defer database.Close()

	lib := library.New(cfg.LibraryPath)
	if cfg.LibraryPath != "" {
		if err := lib.Scan(); err != nil {
			log.Printf("扫描漫画库警告: %v", err)
		}
	}

	gin.SetMode(gin.ReleaseMode)
	r := gin.Default()
	r.Use(cors.Default())

	api.Register(r, lib, database)
	serveFrontend(r)

	log.Printf("本机访问:    http://localhost:%s", cfg.Port)
	log.Printf("----------------------------------------------------------------")
    log.Printf("提示：同局域网下的其他设备（如手机）可通过浏览器访问以下地址中的一个。")
    log.Printf("建议优先选择排序靠前的地址。")
    log.Printf("注意：部分地址可能无法连接。")
	for _, ip := range api.GetLocalIPs() {
		log.Printf("局域网访问:  http://%s:%s", ip, cfg.Port)
	}
	if cfg.LibraryPath == "" {
		log.Printf("提示: 未配置漫画目录，请在设置页面配置")
	}
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("启动失败: %v", err)
	}
}
