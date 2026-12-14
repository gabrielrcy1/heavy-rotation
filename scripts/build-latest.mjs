// Rebuilds latest.json from the Heavy Rotation CMS (Framer Server API).
// Runs in GitHub Actions. Needs FRAMER_API_KEY and FRAMER_PROJECT_URL.
import { connect } from "framer-api"
import { readFileSync, writeFileSync, existsSync } from "node:fs"

const SITE_URL = "https://spinning-website-584113.framer.app"
const OUT = "latest.json"
const COLLECTION = "Reviews"

const key = process.env.FRAMER_API_KEY
const project = process.env.FRAMER_PROJECT_URL
if (!key || !project) throw new Error("Missing FRAMER_API_KEY or FRAMER_PROJECT_URL")

// Field values may come back raw or as { type, value }.
const unwrap = v => (v && typeof v === "object" && !Array.isArray(v) && "value" in v && "type" in v ? v.value : v)

function imageUrl(v) {
  v = unwrap(v)
  if (!v) return ""
  let u = typeof v === "string" ? v : v.url || v.src || ""
  if (u.startsWith("data:framer/asset-reference,")) {
    u = "https://framerusercontent.com/images/" + u.slice("data:framer/asset-reference,".length).split("?")[0]
  }
  return u ? u.split("?")[0] + "?width=400" : ""
}

const tierOf = s => (s >= 100 ? "Holy Grail" : s >= 90 ? "Top Shelf" : s >= 80 ? "Certified" : "")

const framer = await connect(project, key)
let items = []
try {
  const collections = await framer.getCollections()
  const col = collections.find(c => c.name === COLLECTION)
  if (!col) throw new Error(`Collection "${COLLECTION}" not found. Found: ${collections.map(c => c.name).join(", ")}`)
  const fields = await col.getFields()
  const id = Object.fromEntries(fields.map(f => [f.name, f.id]))
  for (const need of ["Artist", "Album", "Headline", "Rating", "Artwork", "Publication date", "Author"]) {
    if (!id[need]) throw new Error(`Field "${need}" missing. Found: ${fields.map(f => f.name).join(", ")}`)
  }
  const raw = await col.getItems()
  console.log(`Read ${raw.length} items`)
  for (const it of raw) {
    if (it.draft) continue
    const f = n => unwrap(it.fieldData?.[id[n]])
    let score = Number(f("Rating"))
    if (!Number.isFinite(score)) score = parseInt(f("Score"), 10)
    const date = new Date(f("Publication date"))
    if (!Number.isFinite(score) || isNaN(date)) {
      console.log("Skipping item with bad score/date:", it.slug)
      continue
    }
    items.push({
      artist: f("Artist"),
      album: f("Album"),
      headline: f("Headline"),
      score,
      tier: tierOf(score),
      date: date.toISOString().slice(0, 10),
      url: `${SITE_URL}/reviews/${it.slug.replace(/\(/g, "%28").replace(/\)/g, "%29")}`,
      cover: imageUrl(it.fieldData?.[id["Artwork"]]),
      author: f("Author"),
    })
  }
} finally {
  await framer.disconnect()
}

// Safety: never overwrite the file with an obviously broken result.
if (items.length < 20) throw new Error(`Only ${items.length} reviews built; refusing to overwrite ${OUT}`)
if (items.some(r => !r.artist || !r.album || !r.cover)) {
  const bad = items.filter(r => !r.artist || !r.album || !r.cover)
  throw new Error("Reviews missing artist/album/cover: " + bad.map(r => r.url).join(", "))
}

// Newest first. Same-day ties keep the order of the existing file; unknown items go first.
const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { reviews: [] }
const rank = r => {
  const i = old.reviews.findIndex(o => o.url === r.url)
  return i < 0 ? -1 : i
}
items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : rank(a) - rank(b)))

const sameReviews = JSON.stringify(old.reviews) === JSON.stringify(items)
if (sameReviews) {
  console.log("No changes in reviews; leaving latest.json untouched.")
  process.exit(0)
}

const diffs = items.filter((r, i) => JSON.stringify(r) !== JSON.stringify(old.reviews.find(o => o.url === r.url)))
console.log(`${diffs.length} review(s) new or changed:`, diffs.map(r => `${r.artist} - ${r.album}`).join("; "))

const tiers = {}
for (const t of ["Holy Grail", "Top Shelf", "Certified"]) {
  const n = items.filter(r => r.tier === t).length
  if (n) tiers[t] = n
}
const out = {
  site: "Heavy Rotation",
  siteUrl: SITE_URL,
  total: items.length,
  average: Math.round((items.reduce((s, r) => s + r.score, 0) / items.length) * 10) / 10,
  tiers,
  reviews: items,
  updatedAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
}
writeFileSync(OUT, JSON.stringify(out, null, 1))
console.log("Wrote", OUT)
