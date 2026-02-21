package db

import (
	"database/sql"
	"time"

	_ "modernc.org/sqlite"
)

type DB struct {
	conn *sql.DB
}

func New(path string) (*DB, error) {
	conn, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	conn.SetMaxOpenConns(1) // SQLite 单写连接
	if err := migrate(conn); err != nil {
		return nil, err
	}
	return &DB{conn: conn}, nil
}

func (d *DB) Close() error { return d.conn.Close() }

func migrate(conn *sql.DB) error {
	_, err := conn.Exec(`
		CREATE TABLE IF NOT EXISTS progress (
			comic_id     TEXT PRIMARY KEY,
			chapter_idx  INTEGER NOT NULL DEFAULT 0,
			page_idx     INTEGER NOT NULL DEFAULT 0,
			updated_at   DATETIME NOT NULL
		);
		CREATE TABLE IF NOT EXISTS favorites (
			comic_id   TEXT PRIMARY KEY,
			created_at DATETIME NOT NULL
		);
	`)
	return err
}

type Progress struct {
	ComicID    string    `json:"comicId"`
	ChapterIdx int       `json:"chapterIdx"`
	PageIdx    int       `json:"pageIdx"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

func (d *DB) SaveProgress(comicID string, chapterIdx, pageIdx int) error {
	_, err := d.conn.Exec(`
		INSERT INTO progress(comic_id, chapter_idx, page_idx, updated_at)
		VALUES(?,?,?,?)
		ON CONFLICT(comic_id) DO UPDATE SET
			chapter_idx=excluded.chapter_idx,
			page_idx=excluded.page_idx,
			updated_at=excluded.updated_at
	`, comicID, chapterIdx, pageIdx, time.Now())
	return err
}

func (d *DB) GetProgress(comicID string) (*Progress, error) {
	row := d.conn.QueryRow(
		`SELECT comic_id, chapter_idx, page_idx, updated_at FROM progress WHERE comic_id=?`,
		comicID,
	)
	var p Progress
	if err := row.Scan(&p.ComicID, &p.ChapterIdx, &p.PageIdx, &p.UpdatedAt); err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}
	return &p, nil
}

func (d *DB) GetAllProgress() ([]Progress, error) {
	rows, err := d.conn.Query(`SELECT comic_id, chapter_idx, page_idx, updated_at FROM progress ORDER BY updated_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []Progress
	for rows.Next() {
		var p Progress
		if err := rows.Scan(&p.ComicID, &p.ChapterIdx, &p.PageIdx, &p.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, p)
	}
	return list, rows.Err()
}

func (d *DB) AddFavorite(comicID string) error {
	_, err := d.conn.Exec(
		`INSERT OR IGNORE INTO favorites(comic_id, created_at) VALUES(?,?)`,
		comicID, time.Now(),
	)
	return err
}

func (d *DB) RemoveFavorite(comicID string) error {
	_, err := d.conn.Exec(`DELETE FROM favorites WHERE comic_id=?`, comicID)
	return err
}

func (d *DB) GetFavorites() ([]string, error) {
	rows, err := d.conn.Query(`SELECT comic_id FROM favorites ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}
