package library

import (
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"unicode"
)

// 支持的图片格式
var imageExts = map[string]bool{
	".jpg": true, ".jpeg": true, ".png": true,
	".webp": true, ".gif": true, ".avif": true,
}

type Page struct {
	Index    int    `json:"index"`
	Filename string `json:"filename"`
}

type Chapter struct {
	Index int    `json:"index"`
	Name  string `json:"name"`
	Pages []Page `json:"pages,omitempty"`
}

type Comic struct {
	ID           string    `json:"id"` // 相对路径，URL encoded
	Title        string    `json:"title"`
	CoverPath    string    `json:"coverPath"` // 第一章第一页的绝对路径
	ChapterCount int       `json:"chapterCount"`
	Chapters     []Chapter `json:"chapters,omitempty"`
}

type Library struct {
	root   string
	mu     sync.RWMutex
	comics []Comic
}

func New(root string) *Library {
	abs, _ := filepath.Abs(root)
	return &Library{root: abs}
}

func (l *Library) Root() string {
	l.mu.RLock()
	defer l.mu.RUnlock()
	return l.root
}

// SetRoot 更改库路径并重新扫描
func (l *Library) SetRoot(root string) error {
	abs, err := filepath.Abs(root)
	if err != nil {
		return err
	}
	l.mu.Lock()
	l.root = abs
	l.mu.Unlock()
	return l.Scan()
}

// Scan 扫描库目录，重建内存缓存
func (l *Library) Scan() error {
	l.mu.RLock()
	root := l.root
	l.mu.RUnlock()

	entries, err := os.ReadDir(root)
	if err != nil {
		return err
	}

	var comics []Comic
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		comic, err := l.scanComic(e.Name())
		if err != nil || len(comic.Chapters) == 0 {
			continue
		}
		comics = append(comics, comic)
	}
	naturalSortComics(comics)

	l.mu.Lock()
	l.comics = comics
	l.mu.Unlock()
	return nil
}

func (l *Library) scanComic(dirName string) (Comic, error) {
	comicPath := filepath.Join(l.root, dirName)
	entries, err := os.ReadDir(comicPath)
	if err != nil {
		return Comic{}, err
	}

	var chapters []Chapter
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		pages, err := l.scanChapterPages(dirName, e.Name())
		if err != nil || len(pages) == 0 {
			continue
		}
		chapters = append(chapters, Chapter{Name: e.Name(), Pages: pages})
	}
	naturalSortChapters(chapters)
	for i := range chapters {
		chapters[i].Index = i
	}

	coverPath := ""
	if len(chapters) > 0 && len(chapters[0].Pages) > 0 {
		coverPath = filepath.Join(l.root, dirName, chapters[0].Name, chapters[0].Pages[0].Filename)
	}

	// 默认不带 pages 数据，减少内存占用
	chaptersNoPages := make([]Chapter, len(chapters))
	for i, ch := range chapters {
		chaptersNoPages[i] = Chapter{Index: ch.Index, Name: ch.Name}
	}

	return Comic{
		ID:           dirName,
		Title:        dirName,
		CoverPath:    coverPath,
		ChapterCount: len(chapters),
		Chapters:     chaptersNoPages,
	}, nil
}

func (l *Library) scanChapterPages(comicDir, chapterDir string) ([]Page, error) {
	dir := filepath.Join(l.root, comicDir, chapterDir)
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	var pages []Page
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		ext := strings.ToLower(filepath.Ext(e.Name()))
		if imageExts[ext] {
			pages = append(pages, Page{Filename: e.Name()})
		}
	}
	naturalSortPages(pages)
	for i := range pages {
		pages[i].Index = i
	}
	return pages, nil
}

// GetComics 返回漫画列表（不含 pages）
func (l *Library) GetComics() []Comic {
	l.mu.RLock()
	defer l.mu.RUnlock()
	result := make([]Comic, len(l.comics))
	copy(result, l.comics)
	return result
}

// GetComic 返回指定漫画（不含 pages）
func (l *Library) GetComic(id string) (Comic, bool) {
	l.mu.RLock()
	defer l.mu.RUnlock()
	for _, c := range l.comics {
		if c.ID == id {
			return c, true
		}
	}
	return Comic{}, false
}

// GetChapter 返回章节及其 pages
func (l *Library) GetChapter(comicID string, chapterIndex int) (Chapter, bool) {
	comic, ok := l.GetComic(comicID)
	if !ok || chapterIndex < 0 || chapterIndex >= len(comic.Chapters) {
		return Chapter{}, false
	}
	ch := comic.Chapters[chapterIndex]
	pages, err := l.scanChapterPages(comicID, ch.Name)
	if err != nil {
		return Chapter{}, false
	}
	ch.Pages = pages
	return ch, true
}

// ImagePath 返回图片的绝对路径，并验证在库目录内防止路径穿越
func (l *Library) ImagePath(comicID, chapterName, filename string) (string, bool) {
	p := filepath.Join(l.root, comicID, chapterName, filename)
	// 安全校验：必须在 root 目录内
	rel, err := filepath.Rel(l.root, p)
	if err != nil || strings.HasPrefix(rel, "..") {
		return "", false
	}
	if _, err := os.Stat(p); err != nil {
		return "", false
	}
	return p, true
}

// ---- 自然排序工具 ----

func naturalKey(s string) []any {
	var parts []any
	i := 0
	for i < len(s) {
		if unicode.IsDigit(rune(s[i])) {
			j := i
			for j < len(s) && unicode.IsDigit(rune(s[j])) {
				j++
			}
			n, _ := strconv.Atoi(s[i:j])
			parts = append(parts, n)
			i = j
		} else {
			j := i
			for j < len(s) && !unicode.IsDigit(rune(s[j])) {
				j++
			}
			parts = append(parts, strings.ToLower(s[i:j]))
			i = j
		}
	}
	return parts
}

func naturalLess(a, b string) bool {
	ka, kb := naturalKey(a), naturalKey(b)
	for i := 0; i < len(ka) && i < len(kb); i++ {
		switch va := ka[i].(type) {
		case int:
			if vb, ok := kb[i].(int); ok {
				if va != vb {
					return va < vb
				}
			} else {
				return true
			}
		case string:
			if vb, ok := kb[i].(string); ok {
				if va != vb {
					return va < vb
				}
			} else {
				return false
			}
		}
	}
	return len(ka) < len(kb)
}

func naturalSortComics(c []Comic) {
	sort.Slice(c, func(i, j int) bool { return naturalLess(c[i].Title, c[j].Title) })
}
func naturalSortChapters(c []Chapter) {
	sort.Slice(c, func(i, j int) bool { return naturalLess(c[i].Name, c[j].Name) })
}
func naturalSortPages(p []Page) {
	sort.Slice(p, func(i, j int) bool { return naturalLess(p[i].Filename, p[j].Filename) })
}
