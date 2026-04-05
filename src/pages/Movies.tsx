import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/movies.module.css';

const STATUS_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  'Watched':      { bg: 'rgba(52,211,153,.12)',  text: '#0f7a5a', dot: '#34d399' },
  'Plan to Watch':{ bg: 'rgba(129,140,248,.12)', text: '#4338ca', dot: '#818cf8' },
  'Watching':     { bg: 'rgba(251,191,36,.12)',  text: '#92400e', dot: '#fbbf24' },
  'Dropped':      { bg: 'rgba(248,113,113,.12)', text: '#991b1b', dot: '#f87171' },
};

const MODAL_ACTIONS = [
  { label: 'Mark as Watched',      status: 'Watched',      icon: '✓', color: '#34d399' },
  { label: 'Currently Watching',   status: 'Watching',     icon: '▶', color: '#fbbf24' },
  { label: 'Add to Plan to Watch', status: 'Plan to Watch',icon: '＋', color: '#818cf8' },
  { label: 'Drop it',              status: 'Dropped',      icon: '✕', color: '#f87171' },
];

const ALL_STATUSES = ['All', 'Watched', 'Watching', 'Plan to Watch', 'Dropped'];
type RangeKey = '7d' | '30d' | '90d';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function Movies({ user }: { user: any }) {
  const [watches, setWatches]       = useState<any[]>([]);
  const [moviesList, setMoviesList] = useState<any[]>([]);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [filter, setFilter]         = useState('All');
  const [timeRange, setTimeRange]   = useState<RangeKey>('30d');
  const [selectedMovie, setSelectedMovie] = useState<any | null>(null);
  const [formData, setFormData]     = useState({ watch_id: '', status: 'Watched' });

  const [catalogSearch, setCatalogSearch]       = useState('');
  const [catalogGenre, setCatalogGenre]         = useState('All');
  const [catalogMinRating, setCatalogMinRating] = useState(0);

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [watchesRes, moviesRes] = await Promise.all([
        fetch(`/api/watches/${user.user_id}`, { headers: authHeaders() }),
        fetch('/api/movies',                  { headers: authHeaders() })
      ]);
      const watchesData = await watchesRes.json();
      const moviesData  = await moviesRes.json();
      setWatches(Array.isArray(watchesData) ? watchesData : []);
      setMoviesList(Array.isArray(moviesData) ? moviesData : []);
      if (Array.isArray(moviesData) && moviesData.length > 0)
        setFormData(prev => ({ ...prev, watch_id: moviesData[0].watch_id.toString() }));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/watches', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          ...formData,
          watched_date: formData.status === 'Watched'
            ? new Date().toISOString().split('T')[0]
            : null
        })
      });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedMovie) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/watches/update/${selectedMovie.watch_id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          status:       newStatus,
          added_date:   selectedMovie.added_date,
          watched_date: newStatus === 'Watched'
            ? new Date().toISOString().split('T')[0]
            : null
        })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Failed to update watch status:', errorData);
      }
      await fetchData();
    } catch (e) { console.error('Error updating watch:', e); }
    finally {
      setSaving(false);
      setSelectedMovie(null);
    }
  };

  const allCatalogGenres = useMemo(() => {
    const g = new Set(moviesList.map(m => m.genre).filter(Boolean));
    return ['All', ...Array.from(g)];
  }, [moviesList]);

  const filteredCatalog = useMemo(() => {
    return moviesList.filter(m => {
      const matchSearch  = !catalogSearch ||
        m.title?.toLowerCase().includes(catalogSearch.toLowerCase());
      const matchGenre   = catalogGenre === 'All' || m.genre === catalogGenre;
      const matchRating  = catalogMinRating === 0 ||
        (m.imdb_rating && parseFloat(m.imdb_rating) >= catalogMinRating);
      return matchSearch && matchGenre && matchRating;
    });
  }, [moviesList, catalogSearch, catalogGenre, catalogMinRating]);

  useEffect(() => {
    if (filteredCatalog.length > 0)
      setFormData(prev => ({ ...prev, watch_id: filteredCatalog[0].watch_id.toString() }));
  }, [filteredCatalog]);

  const filteredWatches = useMemo(() => {
    return filter === 'All' ? watches : watches.filter(w => w.status === filter);
  }, [watches, filter]);

  const timelineData = useMemo(() => {
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
    const map: Record<string, number> = {};

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      map[key] = 0;
    }
    watches
      .filter(w => w.status === 'Watched')
      .forEach(w => {
        const dateToUse = w.watched_date || w.added_date;
        if (dateToUse) {
          const key = new Date(dateToUse).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric'
          });
          if (key in map) map[key]++;
        }
      });

    return Object.entries(map).map(([date, count]) => ({ date, count }));
  }, [watches, timeRange]);

  const maxCount    = Math.max(...timelineData.map(d => d.count), 1);
  const totalWatched = timelineData.reduce((s, d) => s + d.count, 0);

  const watchedCount  = watches.filter(w => w.status === 'Watched').length;
  const watchingCount = watches.filter(w => w.status === 'Watching').length;
  const planCount     = watches.filter(w => w.status === 'Plan to Watch').length;

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your watchlist…</p>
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
            <p className={styles.savingText}>Updating your list…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      {}
      {selectedMovie && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedMovie(null)}>
          <div className={styles.modalCard} onClick={e => e.stopPropagation()}>
            <p className={styles.modalTitle}>{selectedMovie.title}</p>
            <p className={styles.modalSub}>
              {selectedMovie.genre && `${selectedMovie.genre} · `}
              {selectedMovie.release_year && `${selectedMovie.release_year} · `}
              {selectedMovie.imdb_rating && `⭐ ${selectedMovie.imdb_rating}/10`}
            </p>

            {selectedMovie.status === 'Watched' ? (
              <div style={{ padding: '16px 0', textAlign: 'center' }}>
                <p style={{ fontSize: 16, color: '#62cb79', margin: '12px 0' }}>
                  This movie is already marked as watched.
                </p>
              </div>
            ) : (
              <div className={styles.modalActions}>
                {MODAL_ACTIONS.map(action => (
                  <button key={action.status}
                    className={`${styles.modalAction} ${selectedMovie.status === action.status ? styles.modalActionActive : ''
                      }`}
                    style={{ '--action-color': action.color } as React.CSSProperties}
                    onClick={() => handleStatusChange(action.status)}>
                    <span className={styles.modalActionIcon}>{action.icon}</span>
                    <span>{action.label}</span>
                    {selectedMovie.status === action.status && (
                      <span style={{
                        marginLeft: 'auto', fontSize: 11,
                        color: action.color, opacity: .8
                      }}>Current</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <button className={styles.modalClose}
              onClick={() => setSelectedMovie(null)}>Close</button>
          </div>
        </div>
      )}

      <div className={styles.container}>

        {}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Watchlist</span>
          <h1 className={styles.heroTitle}>Your <em>watchlist</em></h1>
          <p className={styles.heroSub}>Track what you've watched, what's next, and what to drop.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>{watchedCount}</span>
              <span className={styles.heroStatLbl}>Watched</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{watchingCount}</span>
              <span className={styles.heroStatLbl}>Watching</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{planCount}</span>
              <span className={styles.heroStatLbl}>Plan to Watch</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{watches.length}</span>
              <span className={styles.heroStatLbl}>Total</span>
            </div>
          </div>
        </div>

        {}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Add to Watchlist</h2>

          {/* Search catalog by title, genre, rating */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon}>⌕</span>
              <input className={styles.searchInput}
                placeholder="Search movies…"
                value={catalogSearch}
                onChange={e => setCatalogSearch(e.target.value)} />
            </div>
            <div>
              <select className={styles.select} value={catalogGenre}
                onChange={e => setCatalogGenre(e.target.value)}>
                {allCatalogGenres.map(g => (
                  <option key={g} value={g}>{g === 'All' ? 'All Genres' : g}</option>
                ))}
              </select>
            </div>
          </div>

          {}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 12,
            marginBottom: 18, fontSize: 13, color: '#64748b'
          }}>
            <span style={{ flexShrink: 0 }}>Min IMDb</span>
            <input type="range" min={0} max={9} step={0.5}
              value={catalogMinRating}
              onChange={e => setCatalogMinRating(parseFloat(e.target.value))}
              style={{ flex: 1, accentColor: '#818cf8' }} />
            <span style={{ flexShrink: 0, minWidth: 32, color: '#475569', fontWeight: 500 }}>
              {catalogMinRating > 0 ? `${catalogMinRating}+` : 'Any'}
            </span>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
              <div>
                <label className={styles.label}>
                  Movie / Show
                  <span style={{
                    marginLeft: 6, color: '#94a3b8', fontWeight: 400,
                    textTransform: 'none', fontSize: 11
                  }}>
                    ({filteredCatalog.length} results)
                  </span>
                </label>
                <select className={styles.select} value={formData.watch_id}
                  onChange={e => setFormData({ ...formData, watch_id: e.target.value })}
                  disabled={saving || filteredCatalog.length === 0} required>
                  {filteredCatalog.length === 0
                    ? <option>No movies match</option>
                    : filteredCatalog.map(movie => (
                      <option key={movie.watch_id} value={movie.watch_id}>
                        {movie.title}{movie.release_year ? ` (${movie.release_year})` : ''}
                        {movie.imdb_rating ? ` ⭐${movie.imdb_rating}` : ''}
                      </option>
                    ))
                  }
                </select>
              </div>
              <div>
                <label className={styles.label}>Status</label>
                <select className={styles.select} value={formData.status}
                  onChange={e => setFormData({ ...formData, status: e.target.value })}
                  disabled={saving}>
                  <option value="Watched">Watched</option>
                  <option value="Plan to Watch">Plan to Watch</option>
                  <option value="Watching">Watching</option>
                  <option value="Dropped">Dropped</option>
                </select>
              </div>
            </div>
            <button type="submit" className={styles.btn}
              disabled={saving || filteredCatalog.length === 0}>
              {saving
                ? <><span className={styles.spinnerInline} /> Adding…</>
                : '✦ Add to List'}
            </button>
          </form>
        </div>

        {}
        <div className={styles.card}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 16
          }}>
            <div>
              <h2 className={styles.cardTitle} style={{ margin: '0 0 2px' }}>Watch Activity</h2>
              <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>
                {totalWatched} movie{totalWatched !== 1 ? 's' : ''} added as Watched
                in the last {timeRange === '7d' ? '7' : timeRange === '30d' ? '30' : '90'} days
              </p>
            </div>
            <div className={styles.rangeRow} style={{ margin: 0 }}>
              {(['7d', '30d', '90d'] as RangeKey[]).map(r => (
                <button key={r}
                  className={`${styles.rangeBtn} ${timeRange === r ? styles.rangeBtnActive : ''}`}
                  onClick={() => setTimeRange(r)}>
                  {r === '7d' ? '7D' : r === '30d' ? '30D' : '90D'}
                </button>
              ))}
            </div>
          </div>

          {totalWatched === 0 ? (
            <p className={styles.timelineEmpty}>
              No movies marked as Watched in this period yet.
            </p>
          ) : (
            <div className={styles.timelineChart}>
              {timelineData.map((d, i) => {
                const h = (d.count / maxCount) * 100;
                return (
                  <div key={d.date} className={styles.timelineCol}>
                    <div className={styles.timelineTip}>
                      {d.count} watched · {d.date}
                    </div>
                    <div className={styles.timelineBar}
                      style={{ height: `${h}%`, opacity: d.count === 0 ? 0.15 : 1 }} />
                    {(timeRange === '7d' ||
                      (timeRange === '30d' && i % 5 === 0) ||
                      (timeRange === '90d' && i % 15 === 0)) && (
                        <span className={styles.timelineLbl}>
                          {d.date.split(' ')[1]}
                        </span>
                      )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {}
        <div className={styles.card}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 20
          }}>
            <h2 className={styles.cardTitle} style={{ margin: 0 }}>Your List</h2>
            <div className={styles.filterRow} style={{ margin: 0 }}>
              {ALL_STATUSES.map(s => (
                <button key={s} onClick={() => setFilter(s)}
                  className={`${styles.filterBtn} ${filter === s ? styles.filterBtnActive : ''}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.movieGrid}>
            {filteredWatches.length === 0 ? (
              <p className={styles.emptyText}>
                {filter === 'All'
                  ? 'No movies in your list yet.'
                  : `No movies with status "${filter}".`}
              </p>
            ) : (
              filteredWatches.map((w, i) => {
                const sc = STATUS_COLORS[w.status] ??
                  { bg: '#f1f5f9', text: '#475569', dot: '#94a3b8' };
                return (
                  <div key={i} className={styles.movieEntry}
                    style={{ '--status-color': sc.dot } as React.CSSProperties}
                    onClick={() => setSelectedMovie(w)}>
                    <div>
                      <div style={{
                        display: 'flex', justifyContent: 'space-between',
                        alignItems: 'flex-start'
                      }}>
                        <p className={styles.movieTitle}>
                          {w.title}{w.release_year ? ` (${w.release_year})` : ''}
                        </p>
                        <span className={styles.statusBadge}
                          style={{ background: sc.bg, color: sc.text }}>
                          <span className={styles.statusDot}
                            style={{ background: sc.dot }} />
                          {w.status}
                        </span>
                      </div>
                      {w.genre && <p className={styles.movieGenre}>{w.genre}</p>}
                    </div>
                    <div className={styles.movieMeta}>
                      {w.imdb_rating && <span>⭐ {w.imdb_rating}/10</span>}
                      {w.duration_minutes && <span>⏱ {w.duration_minutes} min</span>}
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