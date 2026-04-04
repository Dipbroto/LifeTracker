import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/finance.module.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const currentYear  = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

function fmt(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function Finance({ user }: { user: any }) {
  const [summary, setSummary]             = useState<any>({});
  const [incomeMonthly, setIncomeMonthly] = useState<any[]>([]);
  const [expenseMonthly, setExpenseMonthly] = useState<any[]>([]);
  const [categories, setCategories]       = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [error, setError]                 = useState('');
  const [activeTab, setActiveTab]         = useState<'expense' | 'income'>('expense');
  const [chartYear, setChartYear]         = useState(currentYear);
  const [catMonth, setCatMonth]           = useState(currentMonth);

  const [formData, setFormData] = useState({
    amount: '', sourceOrCategory: '', note: ''
  });

  useEffect(() => { fetchAll(); }, [user.user_id]);

  useEffect(() => {
    if (!loading) fetchAll(chartYear);
  }, [chartYear]);

  useEffect(() => {
    if (!loading) fetchCategories();
  }, [catMonth]);

  const fetchAll = async (year = chartYear) => {
    try {
      const [sumRes, incRes, expRes, catRes] = await Promise.all([
        fetch(`/api/finance/summary/${user.user_id}`,                              { headers: authHeaders() }),
        fetch(`/api/finance/income-monthly/${user.user_id}?year=${year}`,          { headers: authHeaders() }),
        fetch(`/api/finance/expenses-monthly/${user.user_id}?year=${year}`,        { headers: authHeaders() }),
        fetch(`/api/finance/category/${user.user_id}?year=${year}&month=${catMonth}`, { headers: authHeaders() })
      ]);
      setSummary(await sumRes.json());
      setIncomeMonthly(await incRes.json());
      setExpenseMonthly(await expRes.json());
      setCategories(await catRes.json());
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchMonthly = async () => {
    try {
      const [incRes, expRes] = await Promise.all([
        fetch(`/api/finance/income-monthly/${user.user_id}?year=${chartYear}`,  { headers: authHeaders() }),
        fetch(`/api/finance/expenses-monthly/${user.user_id}?year=${chartYear}`,{ headers: authHeaders() })
      ]);
      setIncomeMonthly(await incRes.json());
      setExpenseMonthly(await expRes.json());
    } catch (e) { console.error(e); }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch(
        `/api/finance/category/${user.user_id}?year=${chartYear}&month=${catMonth}`,
        { headers: authHeaders() }
      );
      setCategories(await res.json());
    } catch (e) { console.error(e); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (parseFloat(formData.amount) <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      const endpoint = activeTab === 'income' ? '/api/income' : '/api/expenses';
      const body = activeTab === 'income'
        ? {
            amount:   parseFloat(formData.amount),
            source:   formData.sourceOrCategory,
            note:     formData.note
          }
        : {
            amount:   parseFloat(formData.amount),
            category: formData.sourceOrCategory,
            note:     formData.note
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Something went wrong.'); return; }
      setFormData({ amount: '', sourceOrCategory: '', note: '' });
      await fetchAll();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const chartData = useMemo(() => {
    const incMap: Record<number, number> = {};
    const expMap: Record<number, number> = {};
    incomeMonthly.forEach(r => { incMap[r.month_num] = parseFloat(r.total); });
    expenseMonthly.forEach(r => { expMap[r.month_num] = parseFloat(r.total); });

    return MONTHS.map((name, idx) => ({
      name,
      income:  incMap[idx + 1] ?? 0,
      expense: expMap[idx + 1] ?? 0,
    }));
  }, [incomeMonthly, expenseMonthly]);

  const maxVal = Math.max(...chartData.map(d => Math.max(d.income, d.expense)), 1);

  const totalIncome    = parseFloat(summary.total_income    ?? 0);
  const totalExpenses  = parseFloat(summary.total_expenses  ?? 0);
  const balance        = parseFloat(summary.balance         ?? 0);

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your finances…</p>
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
            <p className={styles.savingText}>Saving…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      <div className={styles.container}>

        {}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Finance</span>
          <h1 className={styles.heroTitle}>Your <em>money</em></h1>
          <p className={styles.heroSub}>Track income, expenses, and stay on budget.</p>
        </div>

        {}
        <div className={styles.summaryGrid}>
          <div className={`${styles.summaryCard} ${styles.summaryCardBalance}`}>
            <p className={styles.summaryLabel}>Balance — {MONTH_NAMES[currentMonth - 1]}</p>
            <p className={`${styles.summaryAmount} ${balance >= 0 ? styles.summaryAmountPositive : styles.summaryAmountNegative
              }`}>
              {balance >= 0 ? '+' : ''}${fmt(balance)}
            </p>
            <p className={styles.summaryMeta}>
              {summary.income_count ?? 0} income · {summary.expense_count ?? 0} expenses
            </p>
          </div>
          <div className={`${styles.summaryCard} ${styles.summaryCardIncome}`}>
            <p className={styles.summaryLabel}>Income — {MONTH_NAMES[currentMonth - 1]}</p>
            <p className={`${styles.summaryAmount} ${styles.summaryAmountNeutral}`}>
              +${fmt(totalIncome)}
            </p>
            <p className={styles.summaryMeta}>This month so far</p>
          </div>
          <div className={`${styles.summaryCard} ${styles.summaryCardExpense}`}>
            <p className={styles.summaryLabel}>Expenses — {MONTH_NAMES[currentMonth - 1]}</p>
            <p className={`${styles.summaryAmount} ${styles.summaryAmountNegative}`}>
              -${fmt(totalExpenses)}
            </p>
            <p className={styles.summaryMeta}>This month so far</p>
          </div>
        </div>

        {}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Add Transaction</h2>

          <div className={styles.tabRow}>
            <button
              className={`${styles.tab} ${styles.tabExpense} ${activeTab === 'expense' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('expense')}>
              − Add Expense
            </button>
            <button
              className={`${styles.tab} ${styles.tabIncome} ${activeTab === 'income' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('income')}>
              + Add Income
            </button>
          </div>

          {error && <div className={styles.errorBanner}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div>
                <label className={styles.label}>Amount ($)</label>
                <input
                  type="number" step="0.01" min="0.01"
                  className={styles.input}
                  value={formData.amount}
                  onChange={e => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="0.00"
                  disabled={saving}
                  required
                />
              </div>
              <div>
                <label className={styles.label}>
                  {activeTab === 'income' ? 'Source' : 'Category'}
                </label>
                <input
                  type="text"
                  className={styles.input}
                  value={formData.sourceOrCategory}
                  onChange={e => setFormData({ ...formData, sourceOrCategory: e.target.value })}
                  placeholder={activeTab === 'income' ? 'e.g. Salary, Freelance' : 'e.g. Food, Rent'}
                  disabled={saving}
                  required
                />
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label className={styles.label}>Note <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>(optional)</span></label>
              <input
                type="text"
                className={styles.input}
                value={formData.note}
                onChange={e => setFormData({ ...formData, note: e.target.value })}
                placeholder="Add a note…"
                disabled={saving}
              />
            </div>
            <button
              type="submit"
              className={activeTab === 'income' ? styles.btnIncome : styles.btnExpense}
              disabled={saving}
            >
              {saving
                ? <><span className={styles.spinnerInline} /> Saving…</>
                : activeTab === 'income' ? '✦ Save Income' : '✦ Save Expense'}
            </button>
          </form>
        </div>

        {}
        <div className={styles.card}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 4
          }}>
            <h2 className={styles.cardTitle} style={{ margin: 0 }}>
              Income vs Expenses
            </h2>
            <div className={styles.yearRow} style={{ margin: 0 }}>
              <button className={styles.yearBtn}
                onClick={() => setChartYear(y => y - 1)}>←</button>
              <span className={styles.yearLabel}>{chartYear}</span>
              <button
                className={styles.yearBtn}
                onClick={() => setChartYear(y => y + 1)}
                disabled={chartYear >= currentYear}>→</button>
            </div>
          </div>

          <div className={styles.chartLegend}>
            <span>
              <span className={styles.legendDot}
                style={{ background: '#10b981' }} />
              Income
            </span>
            <span>
              <span className={styles.legendDot}
                style={{ background: '#f43f5e' }} />
              Expenses
            </span>
          </div>

          {chartData.every(d => d.income === 0 && d.expense === 0) ? (
            <p className={styles.emptyChart}>No data for {chartYear}.</p>
          ) : (
            <div className={styles.chartWrap}>
              {/* Y axis */}
              <div className={styles.chartYAxis}>
                {[maxVal, maxVal * .75, maxVal * .5, maxVal * .25, 0].map((v, i) => (
                  <span key={i} className={styles.chartYLabel}>
                    ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v.toFixed(0)}
                  </span>
                ))}
              </div>

              <div className={styles.chartArea}>
                <div className={styles.barGroupRow}>
                  {chartData.map((d, i) => (
                    <div key={d.name} className={styles.barGroup}>
                      <div className={styles.barTip}>
                        {d.name}: +${fmt(d.income)} / -${fmt(d.expense)}
                      </div>

                      {/* Income bar */}
                      <div
                        className={styles.barSingle}
                        style={{
                          height: `${(d.income / maxVal) * 100}%`,
                          minHeight: d.income > 0 ? 4 : 0,
                          background: 'linear-gradient(180deg,#34d399,#10b981)',
                          '--delay': `${i * 0.04}s`,
                        } as React.CSSProperties}
                      />

                      {}
                      <div
                        className={styles.barSingle}
                        style={{
                          height: `${(d.expense / maxVal) * 100}%`,
                          minHeight: d.expense > 0 ? 4 : 0,
                          background: 'linear-gradient(180deg,#fb7185,#f43f5e)',
                          '--delay': `${i * 0.04 + 0.02}s`,
                        } as React.CSSProperties}
                      />

                      <span className={styles.barGroupLbl}>{d.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {}
        <div className={styles.card}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 20
          }}>
            <h2 className={styles.cardTitle} style={{ margin: 0 }}>
              Expense Breakdown
            </h2>
            <select
              className={styles.monthSelect}
              value={catMonth}
              onChange={e => setCatMonth(parseInt(e.target.value))}
            >
              {MONTH_NAMES.map((m, i) => (
                <option key={m} value={i + 1}>{m} {chartYear}</option>
              ))}
            </select>
          </div>

          {categories.length === 0 ? (
            <p className={styles.emptyChart}>
              No expenses in {MONTH_NAMES[catMonth - 1]} {chartYear}.
            </p>
          ) : (
            <div className={styles.catGrid}>
              {categories.map((c, i) => (
                <div key={i} className={styles.catRow}>
                  <span className={styles.catLabel}>{c.cat_name}</span>
                  <div className={styles.catBar}>
                    <div
                      className={styles.catBarFill}
                      style={{ width: `${c.pct}%` }}
                    />
                  </div>
                  <span className={styles.catPct}>{c.pct}%</span>
                  <span className={styles.catAmt}>-${fmt(parseFloat(c.total))}</span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}