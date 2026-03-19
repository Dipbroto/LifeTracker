import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/emergency.module.css';

const BLOOD_TYPES = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];

type Contact = {
  contact_id: number;
  full_name: string;
  relationship: string;
  phone_number: string;
  blood_type: string;
  email: string;
  address: string;
};

type FormShape = Omit<Contact, 'contact_id'>;

const EMPTY_FORM: FormShape = {
  full_name: '', relationship: '', phone_number: '',
  blood_type: '', email: '', address: ''
};

export default function EmergencyContacts({ user }: { user: any }) {
  const [contacts, setContacts]         = useState<Contact[]>([]);
  const [loading, setLoading]           = useState(true);
  const [saving, setSaving]             = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [editData, setEditData]         = useState<FormShape>(EMPTY_FORM);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ── Filter state ──────────────────────────────────────────
  const [search, setSearch]                 = useState('');
  const [filterRelation, setFilterRelation] = useState('All');
  const [filterBlood, setFilterBlood]       = useState('All');
  const [filterLocation, setFilterLocation] = useState('All');

  const [formData, setFormData] = useState<FormShape>(EMPTY_FORM);

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res  = await fetch(`/api/emergency-contacts/${user.user_id}`);
      const data = await res.json();
      setContacts(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  // ── Add new contact ───────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/emergency-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id, ...formData })
      });
      setFormData(EMPTY_FORM);
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  // ── Update contact ────────────────────────────────────────
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact) return;
    setSaving(true);
    setSelectedContact(null);
    try {
      await fetch(`/api/emergency-contacts/${selectedContact.contact_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id, ...editData })
      });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  // ── Delete contact ────────────────────────────────────────
  const handleDelete = async () => {
    if (!selectedContact) return;
    setSaving(true);
    setSelectedContact(null);
    setConfirmDelete(false);
    try {
      await fetch(`/api/emergency-contacts/${selectedContact.contact_id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id })
      });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const closeModal = () => {
    setSelectedContact(null);
    setConfirmDelete(false);
    setEditData(EMPTY_FORM);
  };

  // ── Derived filter options ────────────────────────────────
  const allRelations = useMemo(() => {
    const r = new Set(contacts.map(c => c.relationship).filter(Boolean));
    return ['All', ...Array.from(r)];
  }, [contacts]);

  const allLocations = useMemo(() => {
    const l = new Set(
      contacts.map(c => c.address?.split(',')[0]?.trim()).filter(Boolean)
    );
    return ['All', ...Array.from(l)];
  }, [contacts]);

  // ── Filtered contacts ─────────────────────────────────────
  const filtered = useMemo(() => {
    return contacts.filter(c => {
      const matchSearch =
        !search ||
        c.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        c.phone_number?.includes(search) ||
        c.email?.toLowerCase().includes(search.toLowerCase());
      const matchRelation =
        filterRelation === 'All' || c.relationship === filterRelation;
      const matchBlood =
        filterBlood === 'All' || c.blood_type === filterBlood;
      const matchLocation =
        filterLocation === 'All' ||
        c.address?.toLowerCase().startsWith(filterLocation.toLowerCase());
      return matchSearch && matchRelation && matchBlood && matchLocation;
    });
  }, [contacts, search, filterRelation, filterBlood, filterLocation]);

  const hasActiveFilter =
    !!search || filterRelation !== 'All' ||
    filterBlood !== 'All' || filterLocation !== 'All';

  const clearFilters = () => {
    setSearch('');
    setFilterRelation('All');
    setFilterBlood('All');
    setFilterLocation('All');
  };

  // Hero stats
  const total     = contacts.length;
  const withPhone = contacts.filter(c => c.phone_number).length;
  const withBlood = contacts.filter(c => c.blood_type).length;

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your contacts…</p>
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

      {/* ── Saving overlay ── */}
      {saving && (
        <div className={styles.savingOverlay}>
          <div className={styles.savingCard}>
            <div className={styles.savingRing} />
            <p className={styles.savingText}>Saving changes…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      {/* ── Edit / Delete modal ── */}
      {selectedContact && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <div className={styles.modalCard} onClick={e => e.stopPropagation()}>

            <p className={styles.modalTitle}>{selectedContact.full_name}</p>
            <p className={styles.modalSub}>
              {selectedContact.relationship && `${selectedContact.relationship} · `}
              {selectedContact.blood_type && `Blood type ${selectedContact.blood_type}`}
            </p>

            {/* ── Edit form ── */}
            <p className={styles.modalSectionTitle}>Edit Information</p>
            <form onSubmit={handleUpdate}>
              <div className={styles.modalGrid}>
                <div>
                  <label className={styles.modalLabel}>Full Name</label>
                  <input
                    type="text"
                    className={styles.modalInput}
                    value={editData.full_name}
                    onChange={e => setEditData({ ...editData, full_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.modalLabel}>Relationship</label>
                  <input
                    type="text"
                    className={styles.modalInput}
                    value={editData.relationship}
                    onChange={e => setEditData({ ...editData, relationship: e.target.value })}
                    placeholder="e.g. Parent, Friend"
                  />
                </div>
                <div>
                  <label className={styles.modalLabel}>Phone</label>
                  <input
                    type="tel"
                    className={styles.modalInput}
                    value={editData.phone_number}
                    onChange={e => setEditData({ ...editData, phone_number: e.target.value })}
                  />
                </div>
                <div>
                  <label className={styles.modalLabel}>Blood Type</label>
                  <select
                    className={styles.modalSelect}
                    value={editData.blood_type}
                    onChange={e => setEditData({ ...editData, blood_type: e.target.value })}
                  >
                    <option value="">Select…</option>
                    {BLOOD_TYPES.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={styles.modalLabel}>Email</label>
                  <input
                    type="email"
                    className={styles.modalInput}
                    value={editData.email}
                    onChange={e => setEditData({ ...editData, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className={styles.modalLabel}>Address</label>
                  <input
                    type="text"
                    className={styles.modalInput}
                    value={editData.address}
                    onChange={e => setEditData({ ...editData, address: e.target.value })}
                  />
                </div>
              </div>

              <button type="submit" className={styles.modalSaveBtn}>
                ✓ Save Changes
              </button>
            </form>

            <hr className={styles.modalDivider} />

            {/* ── Delete ── */}
            {!confirmDelete ? (
              <button
                className={styles.modalDanger}
                onClick={() => setConfirmDelete(true)}
              >
                <span>🗑</span>
                Delete this contact
              </button>
            ) : (
              <div>
                <p style={{ fontSize:13, color:'#ef4444', marginBottom:10, fontWeight:500 }}>
                  Are you sure? This cannot be undone.
                </p>
                <div style={{ display:'flex', gap:8 }}>
                  <button
                    className={styles.modalDanger}
                    style={{ flex:1, justifyContent:'center' }}
                    onClick={handleDelete}
                  >
                    Yes, delete
                  </button>
                  <button
                    className={styles.modalClose}
                    style={{ flex:1, marginTop:0 }}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <button className={styles.modalClose} onClick={closeModal}>
              Close
            </button>

          </div>
        </div>
      )}

      <div className={styles.container}>

        {/* ── Hero ── */}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Emergency</span>
          <h1 className={styles.heroTitle}>Your <em>contacts</em></h1>
          <p className={styles.heroSub}>Keep important people safe and accessible at all times.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>{total}</span>
              <span className={styles.heroStatLbl}>Total</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{withPhone}</span>
              <span className={styles.heroStatLbl}>With Phone</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{withBlood}</span>
              <span className={styles.heroStatLbl}>Blood Type Known</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{allRelations.length - 1}</span>
              <span className={styles.heroStatLbl}>Relation Types</span>
            </div>
          </div>
        </div>

        {/* ── Add New Contact ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Add New Contact</h2>
          <form onSubmit={handleSubmit}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:20 }}>
              <div>
                <label className={styles.label}>Full Name</label>
                <input type="text" className={styles.input}
                  value={formData.full_name}
                  onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="e.g. John Smith" disabled={saving} required />
              </div>
              <div>
                <label className={styles.label}>Relationship</label>
                <input type="text" className={styles.input}
                  value={formData.relationship}
                  onChange={e => setFormData({ ...formData, relationship: e.target.value })}
                  placeholder="e.g. Parent, Sibling" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Phone Number</label>
                <input type="tel" className={styles.input}
                  value={formData.phone_number}
                  onChange={e => setFormData({ ...formData, phone_number: e.target.value })}
                  placeholder="+1 234 567 8900" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Blood Type</label>
                <select className={styles.select}
                  value={formData.blood_type}
                  onChange={e => setFormData({ ...formData, blood_type: e.target.value })}
                  disabled={saving}>
                  <option value="">Select…</option>
                  {BLOOD_TYPES.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label className={styles.label}>Email</label>
                <input type="email" className={styles.input}
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@example.com" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Address</label>
                <input type="text" className={styles.input}
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  placeholder="City, Country" disabled={saving} />
              </div>
            </div>
            <button type="submit" className={styles.btn} disabled={saving}>
              {saving ? <><span className={styles.spinnerInline} /> Saving…</> : '✦ Add Contact'}
            </button>
          </form>
        </div>

        {/* ── Contacts List ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Your Contacts</h2>

          <div className={styles.filterBar}>
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon}>⌕</span>
              <input className={styles.searchInput}
                placeholder="Search by name, phone, email…"
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className={styles.filterSelect} value={filterRelation}
              onChange={e => setFilterRelation(e.target.value)}>
              {allRelations.map(r => (
                <option key={r} value={r}>{r === 'All' ? 'All Relations' : r}</option>
              ))}
            </select>
            <select className={styles.filterSelect} value={filterBlood}
              onChange={e => setFilterBlood(e.target.value)}>
              <option value="All">All Blood Types</option>
              {BLOOD_TYPES.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
            {allLocations.length > 1 && (
              <select className={styles.filterSelect} value={filterLocation}
                onChange={e => setFilterLocation(e.target.value)}>
                {allLocations.map(l => (
                  <option key={l} value={l}>{l === 'All' ? 'All Locations' : l}</option>
                ))}
              </select>
            )}
            {hasActiveFilter && (
              <button className={styles.clearBtn} onClick={clearFilters}>✕ Clear</button>
            )}
          </div>

          {hasActiveFilter && (
            <p className={styles.resultsCount}>
              {filtered.length} of {total} contact{total !== 1 ? 's' : ''} shown
            </p>
          )}

          <div className={styles.contactGrid}>
            {filtered.length === 0 ? (
              <p className={styles.emptyText}>
                {hasActiveFilter ? 'No contacts match your filters.' : 'No emergency contacts added yet.'}
              </p>
            ) : (
              filtered.map((c, i) => {
                const initials = c.full_name
                  ?.split(' ').map((n: string) => n[0]).join('').slice(0,2).toUpperCase() ?? '?';
                return (
                  <div
                    key={i}
                    className={styles.contactCard}
                    style={{ cursor:'pointer' }}
                    onClick={() => {
                      setSelectedContact(c);
                      setEditData({
                        full_name:    c.full_name    ?? '',
                        relationship: c.relationship ?? '',
                        phone_number: c.phone_number ?? '',
                        blood_type:   c.blood_type   ?? '',
                        email:        c.email        ?? '',
                        address:      c.address      ?? '',
                      });
                      setConfirmDelete(false);
                    }}
                  >
                    <div className={styles.contactTop}>
                      <div style={{ display:'flex', alignItems:'center', gap:12, flex:1 }}>
                        <div className={styles.contactAvatar}>{initials}</div>
                        <div>
                          <p className={styles.contactName}>{c.full_name}</p>
                          {c.relationship && (
                            <p className={styles.contactRelation}>{c.relationship}</p>
                          )}
                        </div>
                      </div>
                      {c.blood_type && (
                        <span className={styles.bloodBadge}>{c.blood_type}</span>
                      )}
                    </div>
                    <div className={styles.contactDetails}>
                      {c.phone_number && (
                        <div className={styles.contactRow}>
                          <span className={styles.contactRowIcon}>📞</span>
                          <span className={styles.contactRowLabel}>Phone</span>
                          <span>{c.phone_number}</span>
                        </div>
                      )}
                      {c.email && (
                        <div className={styles.contactRow}>
                          <span className={styles.contactRowIcon}>✉</span>
                          <span className={styles.contactRowLabel}>Email</span>
                          <span style={{ wordBreak:'break-all' }}>{c.email}</span>
                        </div>
                      )}
                      {c.address && (
                        <div className={styles.contactRow}>
                          <span className={styles.contactRowIcon}>📍</span>
                          <span className={styles.contactRowLabel}>Address</span>
                          <span>{c.address}</span>
                        </div>
                      )}
                    </div>
                    {/* Edit hint */}
                    <div style={{ fontSize:11, color:'#94a3b8', marginTop:4 }}>
                      Click to edit or delete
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