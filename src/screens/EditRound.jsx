import { useState } from 'react'
import { useData } from '../lib/store.jsx'
import { roundTotals } from '../lib/stats.js'
import { ConfirmButton, Segmented } from '../components/ui.jsx'
import { TOUR_NAME } from '../lib/tour.js'

const toPar = (n) => (n > 0 ? `+${n}` : n === 0 ? 'E' : String(n))
const n = (v) => (v === '' || v == null ? null : Number(v))

export const KINDS = [
  { value: 'casual', label: 'Fun' },
  { value: 'practice', label: 'Practice' },
  { value: 'uskids', label: '🏆 U.S. Kids' },
  { value: 'event', label: 'Other tournament' },
]
export const kindOf = (r) => (r.kind === 'event' ? (r.event?.tour ? 'uskids' : 'event') : r.kind || 'casual')
// What to save for a picked kind, keeping any field scores or notes already there.
export const kindPatch = (r, kind) => {
  if (kind === 'uskids') return { kind: 'event', event: { ...(r.event || {}), tour: TOUR_NAME } }
  if (kind === 'event') return { kind: 'event', event: { ...(r.event || {}), tour: null } }
  return { kind }
}

const blankHole = () => ({ par: 4, metres: null, score: null, putts: null, tee: null, penalties: 0, sand: null, routine: null, shots: [] })

// Fix anything about a saved round: course, date, what kind it was, and each hole.
export default function EditRound({ round, onDone }) {
  const { profile, updateEntry, deleteEntry } = useData()
  const [course, setCourse] = useState(round.course || '')
  const [date, setDate] = useState((round.date || new Date().toISOString()).slice(0, 10))
  const [kind, setKind] = useState(kindOf(round))
  const [finished, setFinished] = useState(round.status !== 'live')
  const totalOnly = !round.holes?.length && round.totalScore != null
  const [total, setTotal] = useState(round.totalScore ?? '')
  const [totalPar, setTotalPar] = useState(round.totalPar ?? 36)
  const [holes, setHoles] = useState((round.holes || []).map((h) => ({ par: h.par ?? 4, score: h.score ?? '', putts: h.putts ?? '' })))

  const setHole = (i, k, v) => setHoles((hs) => hs.map((h, j) => (j === i ? { ...h, [k]: v } : h)))
  const holesOut = holes.map((h, i) => ({ ...(round.holes?.[i] || blankHole()), par: Number(h.par) || 4, score: n(h.score), putts: n(h.putts) }))
  const preview = roundTotals(totalOnly ? { holes: [], totalScore: n(total), totalPar: n(totalPar), holesPlanned: round.holesPlanned } : { holes: holesOut })
  const first = round.firstHole || 1

  const save = async () => {
    const keepTime = round.date && round.date.slice(0, 10) === date
    const patch = {
      course: course.trim(),
      date: keepTime ? round.date : new Date(`${date}T12:00:00`).toISOString(),
      ...kindPatch(round, kind),
      ...(totalOnly ? { totalScore: n(total), totalPar: n(totalPar) } : { holes: holesOut, holesPlanned: holesOut.length }),
    }
    if (finished && round.status === 'live') Object.assign(patch, { status: 'done', finishedAt: new Date().toISOString() })
    if (!finished && round.status !== 'live') patch.status = 'live'
    await updateEntry(round.id, patch)
    onDone()
  }

  return (
    <div className="stack">
      <button type="button" className="back" onClick={onDone}>‹ Back</button>
      <h1 className="page-title">Edit round</h1>

      <section className="card tour-form">
        <label>
          Course
          <input list="edit-courses" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Course name" />
          <datalist id="edit-courses">{(profile.courses || []).map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>

        <h2>What kind of round?</h2>
        <Segmented options={KINDS} value={kind} onChange={setKind} wrap />
        {kind === 'uskids' && <p className="muted small">Shows on the Tour tab and counts toward Priority Status.</p>}

        {round.status === 'live' && (
          <>
            <h2>Still playing?</h2>
            <Segmented options={[{ value: false, label: 'Still playing' }, { value: true, label: 'Finished' }]} value={finished} onChange={setFinished} />
            <p className="muted small">A round only counts in her stats and the Tour tab once it’s finished.</p>
          </>
        )}

        <h2>Scores</h2>
        {totalOnly ? (
          <div className="two-col">
            <label>Score<input inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} /></label>
            <label>Par<input inputMode="numeric" value={totalPar} onChange={(e) => setTotalPar(e.target.value)} /></label>
          </div>
        ) : (
          <>
            {round.mode === 'shots' && <p className="muted small">Shot-by-shot round: changing a score here keeps her shot taps as they were.</p>}
            <div className="tour-grid-wrap">
              <table className="tour-grid">
                <thead><tr><th>Hole</th><th>Par</th><th>Score</th><th>Putts</th></tr></thead>
                <tbody>
                  {holes.map((h, i) => (
                    <tr key={i}>
                      <td><b>{first + i}</b></td>
                      <td><input inputMode="numeric" value={h.par} onChange={(e) => setHole(i, 'par', e.target.value)} /></td>
                      <td><input inputMode="numeric" value={h.score} onChange={(e) => setHole(i, 'score', e.target.value)} /></td>
                      <td><input inputMode="numeric" value={h.putts} onChange={(e) => setHole(i, 'putts', e.target.value)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="two-col">
              <button type="button" className="btn btn-small" onClick={() => setHoles((hs) => [...hs, { par: 4, score: '', putts: '' }])}>+ Add a hole</button>
              <button type="button" className="btn btn-small" disabled={holes.length <= 1} onClick={() => setHoles((hs) => hs.slice(0, -1))}>− Last hole</button>
            </div>
          </>
        )}
        <div className="score-line">{preview.score ? `${preview.score} (${toPar(preview.toPar)}) over ${preview.holesPlayed} holes${preview.putts != null ? ` · ${preview.putts} putts` : ''}` : 'No score yet'}</div>

        <button type="button" className="btn btn-primary btn-xl" disabled={!date} onClick={save}>Save changes</button>
        <ConfirmButton className="btn btn-ghost danger" onConfirm={async () => { await deleteEntry(round.id); onDone() }}>Delete this round</ConfirmButton>
      </section>
    </div>
  )
}
