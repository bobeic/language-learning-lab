import { lang, type App } from '../app'
import { hanziOf } from '../lib/data'
import { RADICALS } from '../lib/radicals'
import { langOf } from '../lib/types'
import { openCharSheet, partMeaning } from './chars'
import { h } from './dom'
import { langSwitch } from './lang'
import { renderGrammar } from './grammar'

interface RadicalGroup {
  radical: string
  chars: string[]
  learned: number
}

/** Radicals of every character in your Chinese words, most common first. */
export function radicalGroups(app: App): RadicalGroup[] {
  const learnedChars = new Set<string>()
  const seen = new Set<string>()
  const groups = new Map<string, RadicalGroup>()
  for (const w of app.words) {
    if (langOf(w) !== 'zh' || (w.level !== null && w.level > 4)) continue
    const learned = app.cards.get(`${w.id}:read`)?.fsrs?.state === 2
    for (const ch of hanziOf(w.text)) {
      if (learned) learnedChars.add(ch)
      if (seen.has(ch)) continue
      seen.add(ch)
      const r = app.chars[ch]?.r
      if (!r) continue
      const g = groups.get(r) ?? { radical: r, chars: [], learned: 0 }
      g.chars.push(ch)
      groups.set(r, g)
    }
  }
  for (const g of groups.values()) g.learned = g.chars.filter((c) => learnedChars.has(c)).length
  return [...groups.values()].filter((g) => g.chars.length >= 2).sort((a, b) => b.chars.length - a.chars.length)
}

/** The "Learn" tab: Dutch grammar lessons, or Chinese character parts. */
export function renderLearn(app: App, root: HTMLElement): void {
  if (lang(app) === 'nl') renderGrammar(app, root, () => renderLearn(app, root))
  else renderParts(app, root)
}

function renderParts(app: App, root: HTMLElement): void {
  const groups = radicalGroups(app)
  root.replaceChildren(
    langSwitch(app, () => renderLearn(app, root)),
    h('h1', 'Parts'),
    h(
      'div.parts-intro',
      h('p', 'Characters are built from a few hundred parts. Learn the common ones and a new character becomes a combination you already know.'),
      h(
        'ul',
        h('li', h('b', 'Meaning + sound'), ' (most characters): one part hints at the meaning, one at the sound. 妈 mā = 女 woman + 马 mǎ.'),
        h('li', h('b', 'Idea'), ': the parts combine. 明 bright = 日 sun + 月 moon.'),
        h('li', h('b', 'Picture'), ': a drawing of the thing. 日, 木, 人.'),
      ),
      h('p.meta', 'Below are the radicals (the part a dictionary files a character under) of your HSK 1-4 words, most common first. Tap one to see its characters, then a character to see its parts and write your own story.'),
    ),
    h(
      'div.list',
      ...groups.map((g) => {
        const note = RADICALS[g.radical]
        return h(
          'div.row-radical',
          { onclick: () => renderRadical(app, root, g) },
          h('span.rad', g.radical),
          h('span.l-title', partMeaning(app, g.radical), note?.from ? h('span.def', `short for ${note.from}`) : ''),
          h('span.w-status', `${g.chars.length} characters${g.learned ? ` · ${g.learned} known` : ''}`),
        )
      }),
    ),
  )
}

function renderRadical(app: App, root: HTMLElement, g: RadicalGroup): void {
  const note = RADICALS[g.radical]
  root.replaceChildren(
    h('button.link', { onclick: () => renderParts(app, root) }, '← All parts'),
    h('div.rad-head', h('span.rad.big', g.radical), h('div', h('h1', partMeaning(app, g.radical)), note?.from ? h('p.meta', `A squashed form of ${note.from}`) : '')),
    note?.look ? h('p.lesson-text', note.look) : '',
    h('h2', `In your words (${g.chars.length})`),
    h(
      'div.char-grid',
      ...g.chars.map((ch) =>
        h(
          'button.char-tile',
          { onclick: () => openCharSheet(app, ch) },
          h('span.ct-char', ch),
          h('span.ct-py', app.chars[ch]?.p ?? ''),
          app.stories[ch]?.text ? h('span.ct-story', '💭') : '',
        ),
      ),
    ),
  )
}
