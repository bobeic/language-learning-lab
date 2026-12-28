/**
 * How a Chinese character is put together, and what each part is for.
 *
 * Most characters aren't random lines. Roughly:
 *  - picture: a drawing of the thing (日 sun, 木 tree, 人 person)
 *  - idea: parts that combine their meanings (明 bright = 日 sun + 月 moon)
 *  - meaning + sound: one part hints at the meaning, the other at the sound
 *    (妈 mā = 女 woman + 马 mǎ). Most common type.
 * Some simplified characters swapped parts for shorthand that carries no meaning,
 * and for some the origin isn't known, so the data says nothing. Those are the
 * ones where your own story does all the work.
 */

/** One line of Make Me a Hanzi's dictionary.txt. */
export interface SourceChar {
  character: string
  definition?: string
  pinyin?: string[]
  decomposition?: string
  etymology?: { type: 'pictographic' | 'ideographic' | 'pictophonetic'; hint?: string; semantic?: string; phonetic?: string }
  radical?: string
}

export type CharKind = 'picture' | 'idea' | 'meaning+sound' | 'unknown'

/** Compact entry stored in public/data/chars.json. */
export interface CharInfo {
  /** Short definition. */
  d: string
  /** Pinyin. */
  p: string
  k: CharKind
  /** The parts it's drawn from (top-level pieces of its decomposition). */
  parts: string[]
  /** Which part gives the meaning / the sound (meaning+sound characters). */
  m?: string
  s?: string
  /** The dictionary's explanation, e.g. "The light of the sun 日 and moon 月". */
  h?: string
  /** Its radical (the part dictionaries file it under). */
  r?: string
}

const IDS = /[\u2FF0-\u2FFB]/

/** Parts of a decomposition like "⿱⿱爫冖友" -> 爫 冖 友. "？" marks a part with no name. */
export function partsOf(decomposition: string | undefined, self: string): string[] {
  if (!decomposition) return []
  return [...decomposition].filter((c) => !IDS.test(c) && c !== '？' && c !== self)
}

const shortDef = (d = '') => d.split(';')[0].split(',').slice(0, 2).join(',').trim()

export function toCharInfo(c: SourceChar): CharInfo {
  const e = c.etymology
  const k: CharKind = e?.type === 'pictographic' ? 'picture' : e?.type === 'ideographic' ? 'idea' : e?.type === 'pictophonetic' ? 'meaning+sound' : 'unknown'
  const info: CharInfo = { d: shortDef(c.definition), p: c.pinyin?.[0] ?? '', k, parts: partsOf(c.decomposition, c.character) }
  if (e?.semantic) info.m = e.semantic
  if (e?.phonetic) info.s = e.phonetic
  if (e?.hint) info.h = e.hint
  if (c.radical && c.radical !== c.character) info.r = c.radical
  return info
}

export type PartRole = 'meaning' | 'sound' | 'part'

export interface Breakdown {
  char: string
  info: CharInfo | null
  parts: { char: string; role: PartRole; def: string; pinyin: string }[]
  /** For sound parts: does it still sound like the character (ignoring tones)? */
  soundsAlike?: boolean
}

const plain = (p: string) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** What each part of a character does, ready to show. */
export function breakdown(char: string, db: Record<string, CharInfo>): Breakdown {
  const info = db[char] ?? null
  if (!info) return { char, info, parts: [] }
  const roleOf = (p: string): PartRole =>
    p === info.s ? 'sound' : p === info.m || info.k === 'idea' || info.k === 'picture' ? 'meaning' : 'part'
  const parts = info.parts.map((p) => ({ char: p, role: roleOf(p), def: db[p]?.d ?? '', pinyin: db[p]?.p ?? '' }))
  // Sound/meaning parts that are nested deeper than the top level still deserve a line.
  for (const [p, role] of [[info.m, 'meaning'], [info.s, 'sound']] as const) {
    if (p && !parts.some((x) => x.char === p)) parts.push({ char: p, role, def: db[p]?.d ?? '', pinyin: db[p]?.p ?? '' })
  }
  const out: Breakdown = { char, info, parts }
  if (info.s && db[info.s]) out.soundsAlike = plain(db[info.s].p) === plain(info.p)
  return out
}

/** The radical shown for a character: the dictionary's radical, else itself. */
export const radicalOf = (char: string, db: Record<string, CharInfo>) => db[char]?.r ?? char
