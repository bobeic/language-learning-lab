/**
 * Builds public/data/chars.json: how each character is put together, from the
 * "Make Me a Hanzi" dictionary (https://github.com/skishore/makemeahanzi,
 * dictionary.txt, LGPL-3.0, derived from Unihan and CJKlib).
 *
 *   npm run data:chars            # downloads dictionary.txt
 *   npm run data:chars -- <path>  # use a local copy
 *
 * Keeps every character in an HSK 1-7 word, plus the parts those are built from.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { toCharInfo, type SourceChar } from '../src/lib/chars.ts'
import type { Word } from '../src/lib/types.ts'

const SOURCE = 'https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt'

const text = process.argv[2] ? await readFile(process.argv[2], 'utf8') : await (await fetch(SOURCE)).text()
const source = new Map<string, SourceChar>()
for (const line of text.split('\n')) {
  if (!line.trim()) continue
  const c = JSON.parse(line) as SourceChar
  source.set(c.character, c)
}

const words = [
  ...(JSON.parse(await readFile('public/data/hsk.json', 'utf8')) as Word[]),
  ...(JSON.parse(await readFile('public/data/dict.json', 'utf8')) as Word[]).filter((w) => w.level !== null),
]
const wanted = new Set<string>()
const add = (ch: string) => {
  if (wanted.has(ch) || !source.has(ch)) return
  wanted.add(ch)
  for (const part of toCharInfo(source.get(ch)!).parts) add(part)
}
for (const w of words) for (const ch of w.text) if (/\p{Script=Han}/u.test(ch)) add(ch)

const out: Record<string, ReturnType<typeof toCharInfo>> = {}
for (const ch of [...wanted].sort()) out[ch] = toCharInfo(source.get(ch)!)
await writeFile('public/data/chars.json', JSON.stringify(out))
console.log(`chars.json: ${wanted.size} characters`)
