import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const svg = readFileSync('node_modules/svg-cards/svg-cards.svg', 'utf8')
const svgAttrs = svg.match(/<svg([^>]*)>/)[1]
const defsContent = svg.match(/<defs>([\s\S]*?)<\/defs>/)[1]

// ── Step 1: Extract a <g id="..."> group from defs using depth-tracking ────

function extractGroup(id, content) {
  const pattern = new RegExp('<g[^>]*\\bid="' + id + '"[^>]*>')
  const m = pattern.exec(content)
  if (!m) return null
  const startIdx = m.index
  let depth = 0,
    pos = startIdx,
    endIdx = -1
  while (pos < content.length) {
    const no = content.indexOf('<g', pos)
    const nc = content.indexOf('</g>', pos)
    if (nc === -1) break
    if (no !== -1 && no < nc) {
      const c = content[no + 2]
      if (c === '>' || c === ' ' || c === '\n' || c === '\r' || c === '/') {
        depth++
        pos = no + 2
      } else pos = no + 1
    } else {
      depth--
      pos = nc + 4
      if (depth === 0) {
        endIdx = pos
        break
      }
    }
  }
  return endIdx !== -1 ? content.slice(startIdx, endIdx) : null
}

// ── Step 2: Build a map of every def element by id, using raw string slices ─
// Handles all element types (<g>, <rect>, <path>, <linearGradient>, etc.)
// by finding the opening tag with an id, then finding where that element ends.

function buildDefsMap(content) {
  const map = new Map()
  // Find every opening tag that has an id="..." attribute
  const tagPattern = /<([a-zA-Z][\w:-]*)[^>]*\bid="([^"]+)"[^>]*/g
  let m
  while ((m = tagPattern.exec(content)) !== null) {
    const tagName = m[1]
    const id = m[2]
    const startIdx = m.index
    const fullOpenTag = m[0]

    // Self-closing?
    if (fullOpenTag.endsWith('/') || content[m.index + m[0].length] === '/') {
      const closeIdx = content.indexOf('>', startIdx)
      map.set(id, content.slice(startIdx, closeIdx + 1))
      continue
    }

    // Check if the > that closes this opening tag is actually self-closing
    const openTagEnd = content.indexOf('>', startIdx)
    if (content[openTagEnd - 1] === '/') {
      map.set(id, content.slice(startIdx, openTagEnd + 1))
      continue
    }

    // Depth-track open/close of this tag name to find the matching close
    const openToken = '<' + tagName
    const closeToken = '</' + tagName + '>'
    let depth = 0,
      pos = startIdx,
      endIdx = -1
    while (pos < content.length) {
      const no = content.indexOf(openToken, pos)
      const nc = content.indexOf(closeToken, pos)
      if (nc === -1) break
      if (no !== -1 && no < nc) {
        // Make sure it's actually this tag (not e.g. <linearGradient> matching <linear>)
        const charAfter = content[no + openToken.length]
        if (
          charAfter === '>' ||
          charAfter === ' ' ||
          charAfter === '\n' ||
          charAfter === '\r' ||
          charAfter === '/'
        ) {
          depth++
          pos = no + openToken.length
        } else {
          pos = no + 1
        }
      } else {
        depth--
        pos = nc + closeToken.length
        if (depth === 0) {
          endIdx = pos
          break
        }
      }
    }
    if (endIdx !== -1) map.set(id, content.slice(startIdx, endIdx))
  }
  return map
}

// ── Step 3: Collect href="#x" and url(#x) references ───────────────────────

function refsIn(str) {
  const refs = new Set()
  for (const m of str.matchAll(/href="?#([^")\s]+)/g)) refs.add(m[1])
  for (const m of str.matchAll(/url\(#([^)]+)\)/g)) refs.add(m[1])
  return refs
}

// ── Step 4: BFS transitive closure of needed defs ──────────────────────────

function collectNeeded(startRefs, defsMap) {
  const needed = new Set()
  const queue = [...startRefs]
  while (queue.length) {
    const id = queue.pop()
    if (needed.has(id) || !defsMap.has(id)) continue
    needed.add(id)
    for (const ref of refsIn(defsMap.get(id))) {
      if (!needed.has(ref)) queue.push(ref)
    }
  }
  return needed
}

// ── Main ────────────────────────────────────────────────────────────────────

const defsMap = buildDefsMap(defsContent)
console.log(`Found ${defsMap.size} defs elements`)

// All <g id="..."> in defs are potential cards — find the ones that are
// actual standalone cards by looking at their structure:
// Real cards have a card-sized translate like spade_1's translate(1.25,-492.89199)
// Sub-components (ace, base, spade symbol, etc.) have small or zero translates
// The safest explicit list of card-level IDs:
const suits = ['spade', 'heart', 'diamond', 'club']
const cardIds = [...defsMap.keys()].filter(
  id =>
    suits.some(s => id.startsWith(s + '_')) ||
    id === 'back' ||
    id === 'alternate-back' ||
    id === 'joker_red' ||
    id === 'joker_black'
)
console.log(`Found ${cardIds.length} card IDs: ${cardIds.join(', ')}`)

mkdirSync('svg', { recursive: true })

// Back color variants
const BACK_COLORS = {
  back: '#0062ff',
  'back-aqua': '#00ffff',
  'back-black': '#000000',
  'back-blue': '#0000ff',
  'back-fuchsia': '#ff00ff',
  'back-gray': '#808080',
  'back-green': '#008000',
  'back-lime': '#00ff00',
  'back-maroon': '#800000',
  'back-navy': '#000080',
  'back-olive': '#808000',
  'back-purple': '#800080',
  'back-red': '#ff0000',
  'back-silver': '#c0c0c0',
  'back-teal': '#008080',
  'back-yellow': '#ffff00',
  'back-0062ff': '#0062ff'
}

function writeCard(filename, group, neededDefs) {
  const defs = [...neededDefs].map(id => defsMap.get(id)).join('\n')
  writeFileSync(
    `svg/${filename}.svg`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg${svgAttrs}>\n<defs>\n${defs}\n</defs>\n${group}\n</svg>`
  )
}

let written = 0

for (const id of cardIds) {
  const group = extractGroup(id, defsContent)
  if (!group) {
    console.warn(`Could not extract group for "${id}"`)
    continue
  }

  const isBackCard = id === 'back' || id === 'alternate-back'

  if (isBackCard) {
    const prefix = id === 'back' ? 'back' : 'alternate-back'
    const colors = Object.fromEntries(
      Object.entries(BACK_COLORS).map(([name, hex]) => [
        name.replace('back', prefix),
        hex
      ])
    )
    for (const [name, hex] of Object.entries(colors)) {
      const needed = collectNeeded(refsIn(group), defsMap)

      // Replace fill:inherit with the specific color in both defs and group
      const neededEntries = [...needed].map(nid => {
        const el = defsMap.get(nid)
        return [
          nid,
          el
            .replace(/fill:inherit/g, `fill:${hex}`)
            .replace(/fill="inherit"/g, `fill="${hex}"`)
        ]
      })
      const cardGroup = group
        .replace(/fill:inherit/g, `fill:${hex}`)
        .replace(/fill="inherit"/g, `fill="${hex}"`)

      const defsStr = neededEntries.map(([, el]) => el).join('\n')
      writeFileSync(
        `svg/${name}.svg`,
        `<?xml version="1.0" encoding="UTF-8"?>\n<svg${svgAttrs}>\n<defs>\n${defsStr}\n</defs>\n${cardGroup}\n</svg>`
      )
      written++
    }
  } else {
    const needed = collectNeeded(refsIn(group), defsMap)
    writeCard(id, group, needed)
    written++
  }
}

console.log(`Wrote ${written} SVG files to svg/`)
