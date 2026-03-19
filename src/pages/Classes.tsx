import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/classes.module.css';

const DAYS  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const HOURS = Array.from({ length: 10 }, (_, i) => i + 8);

const TYPE_CLASS: Record<string, string> = {
  Lecture:  styles.typeLecture,
  Lab:      styles.typeLab,
  Tutorial: styles.typeTutorial,
};

function fmtTime(t: string): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr   = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${String(m).padStart(2,'0')} ${ampm}`;
}

type Slot = {
  id:           number;
  class_id:     number;
  course_name:  string;
  course_code:  string;
  class_type:   string;
  room_number:  string;
  building_name:string;
  instructor:   string;
  class_day:    string;
  start_time:   string;
  end_time:     string;
  semester:     string;
};

export default function Classes({ user }: { user: any }) {
  const [classesList, setClassesList] = useState<any[]>([]);
  const [routine, setRoutine]         = useState<Slot[]>([]);
  const [semesters, setSemesters]     = useState<string[]>([]);
  const [activeSem, setActiveSem]     = useState('');
  const [newSem, setNewSem]           = useState('');
  const [semError, setSemError]       = useState('');
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [modalError, setModalError]   = useState('');

  const [modal, setModal] = useState<{
    open:     boolean;
    day:      string;
    hour:     number;
    existing: Slot | null;
  }>({ open:false, day:'', hour:8, existing:null });

  const [form, setForm] = useState({
    class_id:   '',
    instructor: '',
  });

  useEffect(() => { fetchInit(); }, [user.user_id]);

  useEffect(() => {
    if (activeSem) fetchRoutine(activeSem);
  }, [activeSem]);

  const fetchInit = async () => {
    try {
      const [classesRes, semRes] = await Promise.all([
        fetch('/api/classes'),
        fetch(`/api/semesters/${user.user_id}`)
      ]);
      const classes = await classesRes.json();
      const sems    = await semRes.json();
      setClassesList(Array.isArray(classes) ? classes : []);
      setSemesters(Array.isArray(sems) ? sems : []);
      if (Array.isArray(sems) && sems.length > 0) setActiveSem(sems[0]);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchRoutine = async (sem: string) => {
    try {
      const res  = await fetch(
        `/api/organizes/${user.user_id}?semester=${encodeURIComponent(sem)}`
      );
      const data = await res.json();
      setRoutine(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
  };

  const handleAddSemester = () => {
    setSemError('');
    if (!/^\d+-\d+$/.test(newSem.trim())) {
      setSemError('Format must be number-number (e.g. 1-1, 2-2)');
      return;
    }
    const trimmed = newSem.trim();
    if (!semesters.includes(trimmed))
      setSemesters(prev => [...prev, trimmed].sort());
    setActiveSem(trimmed);
    setNewSem('');
  };

  // ── Build map: day → hour → array of slots ───────────────
  const slotMap = useMemo(() => {
    const map: Record<string, Record<number, Slot[]>> = {};
    DAYS.forEach(d => { map[d] = {}; });
    routine.forEach(s => {
      const h = parseInt(s.start_time.split(':')[0]);
      if (!map[s.class_day][h]) map[s.class_day][h] = [];
      map[s.class_day][h].push(s);
    });
    return map;
  }, [routine]);

  const openModal = (day: string, hour: number, existing: Slot | null = null) => {
    setModalError('');
    setModal({ open:true, day, hour, existing });
    if (existing) {
      setForm({
        class_id:   existing.class_id.toString(),
        instructor: existing.instructor ?? '',
      });
    } else {
      setForm({
        class_id:   classesList[0]?.class_id.toString() ?? '',
        instructor: '',
      });
    }
  };

  const closeModal = () => {
    setModal({ open:false, day:'', hour:8, existing:null });
    setModalError('');
  };

  const handleSave = async () => {
    setModalError('');
    if (!form.class_id) {
      setModalError('Please select a course.');
      return;
    }
    const h         = String(modal.hour).padStart(2,'0');
    const h1        = String(modal.hour + 1).padStart(2,'0');
    const startTime = `${h}:00`;
    const endTime   = `${h1}:00`;
    setSaving(true);
    try {
      const res = await fetch('/api/organizes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id:    user.user_id,
          class_id:   parseInt(form.class_id),
          instructor: form.instructor || null,
          class_day:  modal.day,
          start_time: startTime,
          end_time:   endTime,
          semester:   activeSem,
        })
      });
      const data = await res.json();
      if (!res.ok) { setModalError(data.error ?? 'Something went wrong.'); return; }
      closeModal();
      await fetchRoutine(activeSem);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!modal.existing) return;
    setSaving(true);
    try {
      await fetch('/api/organizes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: modal.existing.id })
      });
      closeModal();
      await fetchRoutine(activeSem);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const totalClasses = routine.length;
  const totalCredits = useMemo(() => {
    const seen = new Set<number>();
    return routine.reduce((sum, s) => {
      if (!seen.has(s.class_id)) {
        seen.add(s.class_id);
        const c = classesList.find(cl => cl.class_id === s.class_id);
        return sum + (c?.credit ?? 0);
      }
      return sum;
    }, 0);
  }, [routine, classesList]);

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your routine…</p>
        <div className={styles.loadingDots}>
          {[0,1,2].map(i => (
            <span key={i} className={styles.loadingDot}
              style={{ animation:`dot 1.2s ease-in-out ${i*.2}s infinite` }} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.root}>

      {saving && (
        <div className={styles.savingOverlay}>
          <div className={styles.savingCard}>
            <div className={styles.savingRing} />
            <p className={styles.savingText}>Saving…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      {/* ── Cell modal ── */}
      {modal.open && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <div className={styles.modalCard} onClick={e => e.stopPropagation()}>
            <p className={styles.modalTitle}>
              {modal.existing ? 'Edit Class' : 'Add Class'} — {modal.day}
            </p>

            {modalError && (
              <div className={styles.errorBanner}>{modalError}</div>
            )}

            <div className={styles.modalGrid}>

              {/* Assigned time info */}
              <div style={{ gridColumn:'1/-1', padding:'10px 14px',
                background:'#f1f0fe', borderRadius:10, marginBottom:4 }}>
                <span style={{ fontSize:12, color:'#4f46e5', fontWeight:500 }}>
                  📅 {modal.day} &nbsp;·&nbsp;
                  ⏰ {fmtTime(`${String(modal.hour).padStart(2,'0')}:00`)}
                  {' → '}
                  {fmtTime(`${String(modal.hour + 1).padStart(2,'0')}:00`)}
                </span>
              </div>

              {/* Course */}
              <div style={{ gridColumn:'1/-1' }}>
                <label className={styles.label}>Course</label>
                <select className={styles.select} value={form.class_id}
                  onChange={e => setForm({ ...form, class_id: e.target.value })}>
                  {classesList.map(c => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.course_name} ({c.course_code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Instructor */}
              <div style={{ gridColumn:'1/-1' }}>
                <label className={styles.label}>
                  Instructor{' '}
                  <span style={{ textTransform:'none', color:'#cbd5e1', fontWeight:400 }}>
                    (optional)
                  </span>
                </label>
                <input type="text" className={styles.input}
                  value={form.instructor}
                  placeholder="e.g. Dr. Smith"
                  onChange={e => setForm({ ...form, instructor: e.target.value })} />
              </div>

            </div>

            <div className={styles.modalBtnRow}>
              <button className={styles.btnSave}
                onClick={handleSave} disabled={saving}>
                {saving
                  ? <><span className={styles.spinnerInline} /> Saving…</>
                  : modal.existing ? '✓ Update' : '✦ Add Class'}
              </button>
              {modal.existing && (
                <button className={styles.btnDelete} onClick={handleDelete}>
                  🗑 Delete
                </button>
              )}
              <button className={styles.btnCancel} onClick={closeModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.container}>

        {/* ── Hero ── */}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Class Routine</span>
          <h1 className={styles.heroTitle}>Your <em>schedule</em></h1>
          <p className={styles.heroSub}>Organise your classes, plan your semester.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>{totalClasses}</span>
              <span className={styles.heroStatLbl}>Classes</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{totalCredits}</span>
              <span className={styles.heroStatLbl}>Credits</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{activeSem || '—'}</span>
              <span className={styles.heroStatLbl}>Semester</span>
            </div>
          </div>
        </div>

        {/* ── Semester selector ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Semester</h2>
          <div className={styles.semesterRow}>
            {semesters.map(s => (
              <button key={s}
                className={`${styles.semesterChip} ${activeSem===s ? styles.semesterChipActive:''}`}
                onClick={() => setActiveSem(s)}>
                Sem {s}
              </button>
            ))}
            <input
              className={styles.semesterInput}
              placeholder="e.g. 2-1"
              value={newSem}
              onChange={e => setNewSem(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddSemester()}
            />
            <button className={styles.semesterAddBtn} onClick={handleAddSemester}>
              + Add
            </button>
          </div>
          {semError && (
            <p style={{ fontSize:12, color:'#ef4444', margin:'4px 0 0' }}>{semError}</p>
          )}
        </div>

        {/* ── Timetable ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>
            Routine
            {activeSem && (
              <span style={{ fontSize:14, fontWeight:400,
                color:'#94a3b8', marginLeft:10 }}>
                — Semester {activeSem}
              </span>
            )}
          </h2>

          {!activeSem ? (
            <p className={styles.emptyRoutine}>
              Add or select a semester above to see your routine.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.dayHeader}>Day / Time</th>
                    {HOURS.map(h => (
                      <th key={h}>{fmtTime(`${String(h).padStart(2,'0')}:00`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map(day => (
                    <tr key={day}>
                      <td>
                        <div className={styles.timeLabel}>{day}</div>
                      </td>
                        {HOURS.map(hour => {
                        const slots = slotMap[day]?.[hour] ?? [];
                        return (
                          <td key={hour} style={{ position:'relative' }}>
                            {/* + always visible behind filled slots */}
                            <div
                              className={styles.emptyCell}
                              onClick={() => openModal(day, hour)}
                            >
                              {slots.length === 0 && '+'}
                            </div>

                            {/* Filled slots — only first one shown (absolute positioned) */}
                            {slots.length > 0 && (
                              <div
                                className={`${styles.filledCell} ${TYPE_CLASS[slots[0].class_type] ?? ''}`}
                                onClick={e => { e.stopPropagation(); openModal(day, hour, slots[0]); }}
                                style={{ height: '100%' }}
                              >
                                <span className={styles.cellCourse}>{slots[0].course_code}</span>
                                <span className={styles.cellSub}>{slots[0].course_name}</span>
                                <span className={styles.cellTime}>
                                  {fmtTime(slots[0].start_time)} – {fmtTime(slots[0].end_time)}
                                </span>
                                {slots[0].instructor && (
                                  <span className={styles.cellSub}>{slots[0].instructor}</span>
                                )}
                                {slots.length > 1 && (
                                  <span style={{ fontSize:9, color:'#6366f1', fontWeight:500 }}>
                                    +{slots.length - 1} more
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend */}
          {activeSem && (
            <div style={{ display:'flex', gap:16, marginTop:16,
              fontSize:12, color:'#64748b' }}>
              {[
                { color:'#6366f1', bg:'#f1f0fe', label:'Lecture' },
                { color:'#10b981', bg:'#ecfdf5', label:'Lab' },
                { color:'#f59e0b', bg:'#fffbeb', label:'Tutorial' },
              ].map(l => (
                <div key={l.label} style={{ display:'flex', alignItems:'center', gap:6 }}>
                  <span style={{ width:10, height:10, borderRadius:2,
                    background:l.bg, border:`2px solid ${l.color}`,
                    display:'block' }} />
                  {l.label}
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}