import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { breakdown, partsOf, toCharInfo, type CharInfo } from '../src/lib/chars'

describe('character parts', () => {
  it('reads the parts out of a decomposition', () => {
    expect(partsOf('⿱⿱爫冖友', '爱')).toEqual(['爫', '冖', '友'])
    expect(partsOf('⿰？乙', '乞')).toEqual(['乙'])
    expect(partsOf('？', '一')).toEqual([])
  })

  it('keeps what each part is for', () => {
    const ma = toCharInfo({ character: '妈', definition: 'mother, mama', pinyin: ['mā'], decomposition: '⿰女马', etymology: { type: 'pictophonetic', phonetic: '马', semantic: '女', hint: 'woman' }, radical: '女' })
    expect(ma).toEqual({ d: 'mother, mama', p: 'mā', k: 'meaning+sound', parts: ['女', '马'], m: '女', s: '马', h: 'woman', r: '女' })
    const db: Record<string, CharInfo> = { 妈: ma, 女: { d: 'woman', p: 'nǚ', k: 'picture', parts: [] }, 马: { d: 'horse', p: 'mǎ', k: 'picture', parts: [] } }
    const b = breakdown('妈', db)
    expect(b.parts.map((p) => [p.char, p.role])).toEqual([['女', 'meaning'], ['马', 'sound']])
    expect(b.soundsAlike).toBe(true)
  })

  it('has a breakdown for every character in the HSK 1-4 words', () => {
    const chars: Record<string, CharInfo> = JSON.parse(readFileSync('public/data/chars.json', 'utf8'))
    const hsk: { text: string }[] = JSON.parse(readFileSync('public/data/hsk.json', 'utf8'))
    const missing = [...new Set(hsk.flatMap((w) => [...w.text].filter((c) => /\p{Script=Han}/u.test(c))))].filter((c) => !chars[c])
    expect(missing).toEqual([])
    expect(breakdown('明', chars).parts.map((p) => p.char)).toEqual(['日', '月'])
    expect(breakdown('说', chars).parts.find((p) => p.role === 'sound')?.char).toBe('兑')
  })
})
