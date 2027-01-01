/** What the text may hold in braces, and an example of each. */
export const WORDS = ['gọi', 'tên', 'phòng', 'tháng', 'tiền', 'hạn', 'link'] as const
export type Word = (typeof WORDS)[number]

export const DEFAULT_MESSAGE = `Chào {gọi} {tên}, tiền trọ phòng {phòng} tháng {tháng} là {tiền}, hạn đóng {hạn}.
Xem chi tiết và chuyển khoản tại: {link}`

const IN_BRACES = /\{([^{}]*)\}/g

export const unknownWords = (text: string) =>
  [...text.normalize('NFC').matchAll(IN_BRACES)]
    .map(([, word]) => word ?? '')
    .filter((word) => !WORDS.includes(word as Word))

export const fillMessage = (text: string, values: Record<Word, string>) =>
  text.normalize('NFC').replace(IN_BRACES, (all, word: Word) => values[word] ?? all)
