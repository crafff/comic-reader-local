@echo off
chcp 65001 >nul
echo ========================================
echo    漫画阅读器 - 一键编译
echo ========================================

:: 检查 Go
where go >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Go，请先安装: https://go.dev/dl/
    pause & exit /b 1
)

:: 检查 Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js，请先安装: https://nodejs.org/
    pause & exit /b 1
)

echo.
echo [1/3] 安装前端依赖...
cd web
call npm install
if %errorlevel% neq 0 ( echo [错误] npm install 失败 & pause & exit /b 1 )

echo.
echo [2/3] 构建前端...
call npm run build
if %errorlevel% neq 0 ( echo [错误] 前端构建失败 & pause & exit /b 1 )

cd ..

echo.
echo [3/3] 编译后端...
go build -ldflags="-s -w" -o comic-reader.exe .
if %errorlevel% neq 0 ( echo [错误] Go 编译失败 & pause & exit /b 1 )

echo.
echo ========================================
echo    编译成功！
echo ========================================
echo.
echo 运行方式：双击 comic-reader.exe
echo 然后用浏览器打开 http://localhost:8080
echo.
pause
