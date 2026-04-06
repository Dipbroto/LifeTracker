import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/medicines.module.css';

const DOSE_SLOTS = [
  { key: 'morning', label: 'Morning', icon: '🌅' },
  { key: 'noon',    label: 'Noon',    icon: '☀️' },
  { key: 'night',   label: 'Night',   icon: '🌙' },
];

type Medicine = {
  user_id: number;
  medicine_id: number;
  medicine_name: string;
  medicine_type: string;
  description: string;
  frequency: string;
  dosage: string;
  doses_taken: number;
  start_date: string;
  end_date: string | null;
  reminder_time: string | null;
  prescribed_by: string | null;
  is_completed: boolean;
  daily_doses: number;
  doses_remaining: number;
  days_remaining: number | null;
  is_overdue: boolean;
};

const TYPE_CLASS: Record<string, string> = {
  Tablet:    styles.typeTablet,
  Capsule:   styles.typeCapsule,
  Syrup:     styles.typeSyrup,
  Injection: styles.typeInjection,
  Inhaler:   styles.typeInhaler,
  Drops:     styles.typeDrops,
};

function parseFreq(freq: string): [number, number, number] {
  const parts = freq?.split('+').map(Number) ?? [0, 0, 0];
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function Medicines({ user }: { user: any }) {
  const [takes, setTakes]                 = useState<Medicine[]>([]);
  const [medicinesList, setMedicinesList] = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [filter, setFilter]               = useState<'all' | 'ongoing' | 'completed'>('all');
  const [formError, setFormError]         = useState('');
  const [goalNotice, setGoalNotice]       = useState('');
  const [doseErrors, setDoseErrors]       = useState<Record<number, string>>({});
  const [completeError, setCompleteError] = useState<Record<number, string>>({});

  const today = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    medicine_id:   '',
    frequency:     '',
    dosage:        '',
    start_date:    today,
    end_date:      '',
    reminder_time: '',
    prescribed_by: '',
  });

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [takesRes, medsRes] = await Promise.all([
        fetch(`/api/takes/${user.user_id}`, { headers: authHeaders() }),
        fetch('/api/medicines',             { headers: authHeaders() })
      ]);
      const takesData = await takesRes.json();
      const medsData  = await medsRes.json();
      setTakes(Array.isArray(takesData) ? takesData : []);
      setMedicinesList(Array.isArray(medsData) ? medsData : []);
      if (Array.isArray(medsData) && medsData.length > 0)
        setFormData(prev => ({ ...prev, medicine_id: medsData[0].medicine_id.toString() }));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setGoalNotice('');

    if (!/^\d+\+\d+\+\d+$/.test(formData.frequency.trim())) {
      setFormError('Frequency must be in format a+b+c (e.g. 1+0+1, 2+1+2)');
      return;
    }
    if (!formData.dosage || isNaN(Number(formData.dosage)) || Number(formData.dosage) <= 0) {
      setFormError('Dosage must be a positive number');
      return;
    }

    setSaving(true);
    try {
      const selectedMed = medicinesList.find(
        m => m.medicine_id === parseInt(formData.medicine_id)
      );
      const res = await fetch('/api/takes', {
        method:  'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          medicine_id:   parseInt(formData.medicine_id),
          frequency:     formData.frequency.trim(),
          dosage:        formData.dosage,
          start_date:    formData.start_date,
          end_date:      formData.end_date      || null,
          reminder_time: formData.reminder_time || null,
          prescribed_by: formData.prescribed_by || null,
        })
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error ?? 'Something went wrong.'); return; }

      const medName = selectedMed?.medicine_name ?? 'Medicine';
      setGoalNotice(
        `✓ "${medName}" added — a goal "Complete ${medName} course" has been created in your Goals page.`
      );
      setTimeout(() => setGoalNotice(''), 5000);

      setFormData(prev => ({
        ...prev, frequency: '', dosage: '',
        end_date: '', reminder_time: '', prescribed_by: '',
        start_date: today,
      }));
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleDose = async (med: Medicine, slotIndex: number) => {
    const [m, n, ni] = parseFreq(med.frequency);
    const slotVal    = [m, n, ni][slotIndex];
    setDoseErrors(prev => ({ ...prev, [med.medicine_id]: '' }));

    if (slotVal === 0) {
      setDoseErrors(prev => ({
        ...prev,
        [med.medicine_id]: `No dose scheduled for ${DOSE_SLOTS[slotIndex].label}`
      }));
      return;
    }
    if (med.doses_remaining <= 0) {
      setDoseErrors(prev => ({
        ...prev,
        [med.medicine_id]: 'All doses already completed'
      }));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(
        `/api/takes/dose/${user.user_id}/${med.medicine_id}`,
        { method: 'PATCH', headers: authHeaders() }
      );
      const data = await res.json();
      if (!res.ok) {
        setDoseErrors(prev => ({ ...prev, [med.medicine_id]: data.error ?? 'Error' }));
        return;
      }
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleComplete = async (med: Medicine) => {
    setCompleteError(prev => ({ ...prev, [med.medicine_id]: '' }));
    setSaving(true);
    try {
      const res = await fetch(
        `/api/takes/complete-full/${med.medicine_id}`,
        { method: 'PATCH', headers: authHeaders() }
      );
      const data = await res.json();
      if (!res.ok) {
        setCompleteError(prev => ({
          ...prev,
          [med.medicine_id]: data.error ?? 'Failed to complete course'
        }));
        return;
      }
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    if (filter === 'completed') return takes.filter(t =>  t.is_completed);
    if (filter === 'ongoing')   return takes.filter(t => !t.is_completed);
    return takes;
  }, [takes, filter]);

  const ongoing   = takes.filter(t => !t.is_completed).length;
  const completed = takes.filter(t =>  t.is_completed).length;
  const overdue   = takes.filter(t =>  t.is_overdue).length;

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your medicines…</p>
        <div className={styles.loadingDots}>
          {[0, 1, 2].map(i => (
            <span key={i} className={styles.loadingDot}
              style={{ animation: `dot 1.2s ease-in-out ${i * .2}s infinite` }} />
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
            <p className={styles.savingText}>Updating…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      <div className={styles.container}>

        <div className={styles.hero}>
          <span className={styles.heroBadge}>Medicine Tracker</span>
          <h1 className={styles.heroTitle}>Your <em>medicines</em></h1>
          <p className={styles.heroSub}>Track doses, stay on schedule, complete your course.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>{takes.length}</span>
              <span className={styles.heroStatLbl}>Total</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{ongoing}</span>
              <span className={styles.heroStatLbl}>Ongoing</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{completed}</span>
              <span className={styles.heroStatLbl}>Completed</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{overdue}</span>
              <span className={styles.heroStatLbl}>Overdue</span>
            </div>
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Add Medicine</h2>

          {formError && (
            <div className={styles.errorBanner}>{formError}</div>
          )}

          {goalNotice && (
            <div style={{
              padding: '10px 14px',
              marginBottom: 14,
              background: 'rgba(16,185,129,.08)',
              border: '1px solid rgba(16,185,129,.2)',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              color: '#065f46',
              lineHeight: 1.5
            }}>
              {goalNotice}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr',
              gap: 16, marginBottom: 16
            }}>

              <div style={{ gridColumn: '1/-1' }}>
                <label className={styles.label}>Medicine</label>
                <select className={styles.select} value={formData.medicine_id}
                  onChange={e => setFormData({ ...formData, medicine_id: e.target.value })}
                  disabled={saving} required>
                  {medicinesList.map(m => (
                    <option key={m.medicine_id} value={m.medicine_id}>
                      {m.medicine_name} ({m.medicine_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={styles.label}>
                  Frequency
                  <span style={{
                    textTransform: 'none', fontWeight: 400,
                    color: '#94a3b8', marginLeft: 6
                  }}>
                    (morning+noon+night)
                  </span>
                </label>
                <input type="text" className={styles.input}
                  value={formData.frequency}
                  onChange={e => setFormData({ ...formData, frequency: e.target.value })}
                  placeholder="e.g. 1+0+1"
                  disabled={saving} required />
              </div>

              <div>
                <label className={styles.label}>Total Dosage (number of doses)</label>
                <input type="number" min="1" className={styles.input}
                  value={formData.dosage}
                  onChange={e => setFormData({ ...formData, dosage: e.target.value })}
                  placeholder="e.g. 30"
                  disabled={saving} required />
              </div>

              <div>
                <label className={styles.label}>Start Date</label>
                <input type="date" className={styles.input}
                  value={formData.start_date}
                  onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                  disabled={saving} required />
              </div>

              <div>
                <label className={styles.label}>
                  End Date{' '}
                  <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>
                    (optional)
                  </span>
                </label>
                <input type="date" className={styles.input}
                  value={formData.end_date}
                  onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                  disabled={saving} />
              </div>

              <div>
                <label className={styles.label}>
                  Reminder Time{' '}
                  <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>
                    (optional)
                  </span>
                </label>
                <input type="time" className={styles.input}
                  value={formData.reminder_time}
                  onChange={e => setFormData({ ...formData, reminder_time: e.target.value })}
                  disabled={saving} />
              </div>

              <div>
                <label className={styles.label}>
                  Prescribed By{' '}
                  <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>
                    (optional)
                  </span>
                </label>
                <input type="text" className={styles.input}
                  value={formData.prescribed_by}
                  onChange={e => setFormData({ ...formData, prescribed_by: e.target.value })}
                  disabled={saving} />
              </div>

            </div>

            <button type="submit" className={styles.btn} disabled={saving}>
              {saving
                ? <><span className={styles.spinnerInline} /> Adding…</>
                : '+ Add Medicine'}
            </button>
          </form>
        </div>

        <div className={styles.card}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 20
          }}>
            <h2 className={styles.cardTitle} style={{ margin: 0 }}>Your Medicines</h2>
            <div className={styles.filterRow} style={{ margin: 0 }}>
              {(['all', 'ongoing', 'completed'] as const).map(f => (
                <button key={f}
                  className={`${styles.filterBtn} ${filter === f ? styles.filterBtnActive : ''}`}
                  onClick={() => setFilter(f)}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.medGrid}>
            {filtered.length === 0 ? (
              <p className={styles.emptyText}>
                {filter === 'all'
                  ? 'No medicines added yet.'
                  : `No ${filter} medicines.`}
              </p>
            ) : (
              filtered.map(med => {
                const [m, n, ni] = parseFreq(med.frequency);
                const totalDosage = parseInt(med.dosage);
                const pct         = Math.min((med.doses_taken / totalDosage) * 100, 100);
                const doseErr     = doseErrors[med.medicine_id];
                const completeErr = completeError[med.medicine_id];

                return (
                  <div key={med.medicine_id} className={styles.medCard}>

                    <div className={styles.medCardHeader}>
                      <div>
                        <p className={styles.medName}>{med.medicine_name}</p>
                        {med.prescribed_by && (
                          <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0' }}>
                            {med.prescribed_by}
                          </p>
                        )}
                      </div>
                      <span className={`${styles.medType} ${TYPE_CLASS[med.medicine_type] ?? ''}`}>
                        {med.medicine_type}
                      </span>
                    </div>

                    <div className={styles.medCardBody}>

                      {med.description && (
                        <p className={styles.medDesc}>{med.description}</p>
                      )}

                      <div className={styles.medRow}>
                        <span className={styles.medRowLabel}>Frequency</span>
                        <span className={styles.medRowValue}>
                          {med.frequency}
                          <span style={{
                            fontWeight: 400, color: '#94a3b8',
                            fontSize: 11, marginLeft: 6
                          }}>
                            ({med.daily_doses}/day)
                          </span>
                        </span>
                      </div>

                      <div className={styles.progressWrap}>
                        <div className={styles.progressLabel}>
                          <span>{med.doses_taken} taken</span>
                          <span>{med.doses_remaining} remaining</span>
                        </div>
                        <div className={styles.progressBar}>
                          <div
                            className={`${styles.progressFill} ${med.is_completed ? styles.progressFillComplete : ''}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div style={{
                          fontSize: 10, color: '#94a3b8', marginTop: 3,
                          textAlign: 'right'
                        }}>
                          {med.doses_taken} / {totalDosage} doses
                        </div>
                      </div>

                      <div className={styles.medRow}>
                        <span className={styles.medRowLabel}>Duration</span>
                        <span className={styles.medRowValue} style={{ fontSize: 12 }}>
                          {new Date(med.start_date).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric'
                          })}
                          {med.end_date && ` → ${new Date(med.end_date).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric'
                          })}`}
                        </span>
                      </div>

                      {med.days_remaining !== null && !med.is_completed && (
                        <div className={styles.medRow}>
                          <span className={styles.medRowLabel}>Days left</span>
                          <span className={styles.medRowValue}
                            style={{ color: med.days_remaining <= 3 ? '#ef4444' : '#0f172a' }}>
                            {med.days_remaining > 0
                              ? `${med.days_remaining} day${med.days_remaining !== 1 ? 's' : ''}`
                              : 'Due today'}
                          </span>
                        </div>
                      )}

                      {med.is_overdue && (
                        <div className={styles.overdueBanner}>
                          🔴 Overdue — end date passed but course not complete
                        </div>
                      )}
                      {!med.is_completed && !med.is_overdue &&
                        med.days_remaining !== null && med.days_remaining <= 3 && (
                          <div className={styles.warningBanner}>
                            ⚠ Only {med.days_remaining} day{med.days_remaining !== 1 ? 's' : ''} left
                          </div>
                        )}
                      {med.is_completed && (
                        <div className={styles.completeBanner}>
                          ✓ Course complete — {med.doses_taken} doses taken
                        </div>
                      )}

                      {doseErr && (
                        <div className={styles.errorBanner} style={{ margin: 0 }}>
                          {doseErr}
                        </div>
                      )}

                      {completeErr && (
                        <div className={styles.errorBanner} style={{ margin: 0 }}>
                          {completeErr}
                        </div>
                      )}

                      {!med.is_completed && (
                        <div className={styles.doseRow}>
                          {DOSE_SLOTS.map((slot, idx) => {
                            const val = [m, n, ni][idx];
                            return (
                              <button
                                key={slot.key}
                                className={`${styles.doseBtn} ${val === 0 ? styles.doseBtnZero : ''}`}
                                onClick={() => handleDose(med, idx)}
                                disabled={val === 0 || saving}
                                title={val === 0
                                  ? `No dose at ${slot.label}`
                                  : `Take ${slot.label} dose (${val}×)`}
                              >
                                <span className={styles.doseBtnIcon}>{slot.icon}</span>
                                <span>{slot.label}</span>
                                <span style={{ fontSize: 10, color: val === 0 ? '#cbd5e1' : '#fb7185' }}>
                                  {val}×
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {!med.is_completed && (
                        <button
                          className={styles.completeBtn}
                          onClick={() => handleComplete(med)}
                          disabled={saving}
                          title="Marks the course complete and logs it as an achieved goal"
                        >
                          ✓ Mark Course Complete
                        </button>
                      )}

                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </div>
  );
}