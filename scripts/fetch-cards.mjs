import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CARDS_TXT = join(__dirname, '..', 'public', 'cards.txt')

// public/cards.txt is normally written by YgoDomainBuilder's manual admin
// "Update All Card Info" sync (its Helpers/CardGuesserExport.cs), which commits and pushes it. That copy takes each printing's
// TCGplayer price and edition from tcgcsv.com, because YGOProDeck dropped `tcgplayer_data` on
// 2026-09-03 (the parameter now 400s). This script is the manual fallback: YGOProDeck's own set
// prices and no editions. Both writers must produce the same 16 columns.
console.log('Fetching card data from YGOPRODeck…')
const res = await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes')
if (!res.ok) {
  console.error(`API error: ${res.status} ${res.statusText}`)
  process.exit(1)
}
const { data } = await res.json()
console.log(`Got ${data.length} cards.`)

// A pipe or newline in a value would shift every later column. YGOProDeck has served both (card
// 77157846's archetype held a pipe), so drop them, as YgoDomainBuilder's export does. Then trim and
// collapse whitespace runs to one space: that same archetype came out as
// ' supports_archetypes    Power Patron', and Trivia Blitz and Card Wordle show it to players.
const stripDelimiters = (value) =>
  String(value)
    .replace(/[|\r\n]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// Format: id|name|frameType|type|attribute|atk|def|level|race|archetype|sets(JSON)|banTcg|views|viewsWeek|tcgDate|tcgplayerPrice
const lines = data.map((c) => {
  const misc = c.misc_info?.[0]
  const sets = (c.card_sets ?? []).map((s) => ({
    setName: s.set_name,
    setCode: s.set_code,
    setRarity: s.set_rarity,
    setPrice: s.set_price,
    setEdition: s.set_edition ?? '',
  }))
  const tcgplayerPrice = c.card_prices?.[0]?.tcgplayer_price ?? ''
  return [
    c.id,
    c.name,
    c.frameType ?? '',
    c.type ?? '',
    c.attribute ?? '',
    c.atk ?? '',
    c.def ?? '',
    c.frameType === 'link' ? (c.linkval ?? '') : (c.level ?? ''),
    c.race ?? '',
    c.archetype ?? '',
    JSON.stringify(sets),
    c.banlist_info?.ban_tcg ?? '',
    misc?.views ?? 0,
    misc?.viewsweek ?? 0,
    misc?.tcg_date ?? '',
    tcgplayerPrice,
  ]
    .map(stripDelimiters)
    .join('|')
})

writeFileSync(CARDS_TXT, lines.join('\n'), 'utf-8')
console.log('Saved public/cards.txt')

// ── Data-fix staleness check ──────────────────────────────────────────────────
// When the API starts returning the correct value, these hardcodes in
// src/utils/dataFixes.ts can be removed.
const DATA_FIX_CHECKS = [
  { id: 95454996, name: 'Maliss <Q> White Binder', field: 'banlist_info.ban_tcg', correctValue: 'Forbidden',
    actual: (c) => c.banlist_info?.ban_tcg ?? null },
]
for (const check of DATA_FIX_CHECKS) {
  const card = data.find((c) => c.id === check.id)
  if (!card) continue
  const actual = check.actual(card)
  if (actual === check.correctValue) {
    console.warn(
      `\n⚠  Data fix for "${check.name}" (ID ${check.id}) is now unnecessary.\n` +
      `   API returned the correct value "${actual}" for ${check.field}.\n` +
      `   Remove the entry from CARD_DATA_FIXES in src/utils/dataFixes.ts.\n`,
    )
  }
}
