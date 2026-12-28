import type { App } from '../app'
import { breakdown, type Breakdown, type CharKind } from '../lib/chars'
import { hanziOf } from '../lib/data'
import { saveStory } from '../lib/db'
import { RADICALS } from '../lib/radicals'
import { h, pinyinEl } from './dom'

const KIND: Record<CharKind, [string, string]> = {
  picture: ['Picture', 'A drawing of the thing itself.'],
  idea: ['Idea', 'Its parts combine their meanings.'],
  'meaning+sound': ['Meaning + sound', 'One part hints at the meaning, the other at the sound.'],
  unknown: ['No origin in the data', 'Often a simplified shorthand whose parts carry no meaning. Your own story does the work here.'],
}

/** Meaning of a part: the friendly radical name if we have one, else the dictionary's. */
export const partMeaning = (app: App, ch: string) => RADICALS[ch]?.meaning ?? app.chars[ch]?.d ?? ''

/** "好 = 女 woman + 子 child" */
export function formula(app: App, b: Breakdown): string {
  if (!b.parts.length) return `${b.char}: ${b.info?.d ?? ''}`
  return `${b.char} = ${b.parts.map((p) => `${p.char} ${p.role === 'sound' ? `(sound ${p.pinyin})` : partMeaning(app, p.char)}`).join(' + ')}`
}

/** The full breakdown of one character: what kind it is, each part's job, your story. */
export function charEl(app: App, ch: string, onPart?: (part: string) => void): HTMLElement {
  const b = breakdown(ch, app.chars)
  const info = b.info
  if (!info) return h('div.char-bd', h('p.meta', `No breakdown for ${ch} yet.`))
  const [kindName, kindNote] = KIND[info.k]
  const partRow = (p: Breakdown['parts'][number]) => {
    const role = p.role === 'sound' ? 'sound' : p.role === 'meaning' ? 'meaning' : 'part'
    const from = RADICALS[p.char]?.from
    return h(
      'div.part',
      { onclick: onPart && app.chars[p.char] ? () => onPart(p.char) : undefined },
      h('span.part-char', p.char),
      h('span', { class: `role role-${role}` }, role),
      h(
        'span.part-def',
        p.role === 'sound'
          ? [`said ${p.pinyin}`, b.soundsAlike ? ' (sounds the same)' : ' (sound has drifted)'].join('')
          : partMeaning(app, p.char),
        from ? h('span.meta', ` · short for ${from}`) : '',
      ),
    )
  }
  const story = h('textarea.story', {
    rows: 2,
    placeholder: info.parts.length ? `e.g. ${formula(app, b).split(' = ')[1]}… make it a little scene` : 'Make up a picture or scene that reminds you of its shape',
  })
  story.value = app.stories[ch]?.text ?? ''
  const saved = h('span.meta.saved')
  story.addEventListener('change', async () => {
    app.stories = await saveStory(app.db, ch, story.value)
    saved.textContent = ' saved ✓'
  })
  // Explanations from the dictionary are about where the character came from; for
  // "meaning + sound" the hint is just the meaning part's gloss, already shown.
  const hint = info.h && info.k !== 'meaning+sound' ? h('p.bd-hint', h('span.meta', 'Origin: '), info.h) : ''
  return h(
    'div.char-bd',
    h('div.bd-head', h('span.bd-char', ch), h('span.bd-info', pinyinEl(info.p), h('span.def', info.d))),
    h('p.bd-kind', h('b', kindName), h('span.meta', ` · ${kindNote}`)),
    b.parts.length ? h('div.parts', ...b.parts.map(partRow)) : '',
    hint,
    h('label.story-label', h('span', 'My story '), h('span.meta', '(your memory aid, not history)'), saved),
    story,
  )
}

/** Breakdowns of every character in a word (for the word sheet). */
export function wordCharsEl(app: App, text: string): HTMLElement {
  const chars = [...new Set(hanziOf(text))]
  return h('div.word-chars', ...chars.map((ch) => charEl(app, ch, (part) => openCharSheet(app, part))))
}

/**
 * Compact version for the back of a card: one line per character with your story
 * if you wrote one; tap to see the full breakdown.
 */
export function cardCharsEl(app: App, text: string): HTMLElement {
  const chars = [...new Set(hanziOf(text))].filter((ch) => app.chars[ch])
  if (!chars.length) return h('span')
  return h(
    'details.card-chars',
    h(
      'summary',
      ...chars.map((ch) => {
        const story = app.stories[ch]?.text
        return h('div.cc-line', formula(app, breakdown(ch, app.chars)), story ? h('div.cc-story', '💭 ', story) : '')
      }),
    ),
    wordCharsEl(app, text),
  )
}

/** A sheet for one character or part (from the Parts tab, or tapping a part). */
export function openCharSheet(app: App, ch: string): void {
  const dialog = h('dialog.sheet', charEl(app, ch, (part) => openCharSheet(app, part)), h('button.primary.wide', { onclick: () => dialog.close() }, 'Done'))
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()
}
