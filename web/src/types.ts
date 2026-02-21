export interface Page {
  index: number
  filename: string
}

export interface Chapter {
  index: number
  name: string
  pages?: Page[]
}

export interface Comic {
  id: string
  title: string
  coverPath: string
  chapterCount: number
  chapters?: Chapter[]
}

export interface Progress {
  comicId: string
  chapterIdx: number
  pageIdx: number
  updatedAt?: string
}
