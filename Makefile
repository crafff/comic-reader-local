.PHONY: dev build clean frontend backend

# 开发模式：Go 后端 + Vite dev server 分别启动
dev-backend:
	go run . -library="C:\your\comics\path"

dev-frontend:
	cd web && npm run dev

# 生产构建（先构建前端，再编译 Go）
build: frontend backend

frontend:
	cd web && npm run build

backend:
	go build -ldflags="-s -w" -o comic-reader.exe .

# 交叉编译
build-linux:
	cd web && npm run build
	GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o comic-reader-linux .

build-mac:
	cd web && npm run build
	GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o comic-reader-mac .

clean:
	rd /s /q web\dist 2>nul || true
	del /f comic-reader.exe 2>nul || true
