package config

import (
	"encoding/json"
	"os"
	"sync"
)

const configFile = "config.json"

type Config struct {
	LibraryPath string `json:"libraryPath"`
	Port        string `json:"port"`
}

var (
	mu  sync.RWMutex
	cfg Config
)

// Load 从 config.json 读取配置，不存在则返回默认值
func Load() Config {
	mu.Lock()
	defer mu.Unlock()

	data, err := os.ReadFile(configFile)
	if err != nil {
		return cfg
	}
	_ = json.Unmarshal(data, &cfg)
	return cfg
}

// Save 将配置写入 config.json
func Save(c Config) error {
	mu.Lock()
	defer mu.Unlock()
	cfg = c
	data, err := json.MarshalIndent(c, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(configFile, data, 0644)
}

func Get() Config {
	mu.RLock()
	defer mu.RUnlock()
	return cfg
}

func IsConfigured() bool {
	mu.RLock()
	defer mu.RUnlock()
	return cfg.LibraryPath != "" && cfg.LibraryPath != "."
}
