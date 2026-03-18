import React, { useState, useEffect } from 'react';

export default function Finance({ user }: { user: any }) {
  const [finance, setFinance] = useState<any>({ income: [], expenses: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'income' | 'expense'>('expense');
  
  const [formData, setFormData] = useState({
    amount: '',
    sourceOrCategory: '',
    note: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/finance/${user.user_id}`);
      const data = await res.json();
      setFinance(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const endpoint = activeTab === 'income' ? '/api/income' : '/api/expenses';
      const body = activeTab === 'income' 
        ? { user_id: user.user_id, amount: parseFloat(formData.amount), source: formData.sourceOrCategory, note: formData.note }
        : { user_id: user.user_id, amount: parseFloat(formData.amount), category: formData.sourceOrCategory, note: formData.note };

      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      setFormData({ amount: '', sourceOrCategory: '', note: '' });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  const incomeArray = Array.isArray(finance?.income) ? finance.income : [];
  const expensesArray = Array.isArray(finance?.expenses) ? finance.expenses : [];

  const totalIncome = incomeArray.reduce((sum: number, i: any) => sum + parseFloat(i.amount), 0);
  const totalExpenses = expensesArray.reduce((sum: number, e: any) => sum + parseFloat(e.amount), 0);
  const balance = totalIncome - totalExpenses;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Finance</h1>
        <p className="text-zinc-500 mt-2">Track your income and expenses.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <p className="text-sm font-medium text-zinc-500">Total Balance</p>
          <h3 className={`text-3xl font-bold mt-2 ${balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            ${balance.toFixed(2)}
          </h3>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <p className="text-sm font-medium text-zinc-500">Total Income</p>
          <h3 className="text-3xl font-bold mt-2 text-zinc-800">${totalIncome.toFixed(2)}</h3>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <p className="text-sm font-medium text-zinc-500">Total Expenses</p>
          <h3 className="text-3xl font-bold mt-2 text-zinc-800">${totalExpenses.toFixed(2)}</h3>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <div className="flex space-x-4 mb-6">
          <button 
            onClick={() => setActiveTab('expense')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'expense' ? 'bg-red-100 text-red-700' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
          >
            Add Expense
          </button>
          <button 
            onClick={() => setActiveTab('income')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
          >
            Add Income
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Amount ($)</label>
              <input 
                type="number" step="0.01"
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                value={formData.amount}
                onChange={e => setFormData({...formData, amount: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                {activeTab === 'income' ? 'Source' : 'Category'}
              </label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                value={formData.sourceOrCategory}
                onChange={e => setFormData({...formData, sourceOrCategory: e.target.value})}
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Note (Optional)</label>
            <input 
              type="text" 
              className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.note}
              onChange={e => setFormData({...formData, note: e.target.value})}
            />
          </div>
          <button 
            type="submit"
            className={`px-4 py-2 text-white rounded-lg transition-colors font-medium ${activeTab === 'income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}
          >
            Save {activeTab === 'income' ? 'Income' : 'Expense'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <h2 className="text-xl font-semibold mb-4 text-zinc-800">Recent Expenses</h2>
          <div className="space-y-3">
            {expensesArray.length === 0 ? <p className="text-zinc-500">No expenses logged.</p> : 
              expensesArray.map((e: any) => (
                <div key={e.expense_id} className="flex justify-between items-center p-3 border border-zinc-100 rounded-lg bg-zinc-50">
                  <div>
                    <p className="font-medium text-zinc-800">{e.category}</p>
                    <p className="text-xs text-zinc-500">{new Date(e.spent_at).toLocaleDateString()}</p>
                  </div>
                  <span className="font-semibold text-red-600">-${parseFloat(e.amount).toFixed(2)}</span>
                </div>
              ))
            }
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <h2 className="text-xl font-semibold mb-4 text-zinc-800">Recent Income</h2>
          <div className="space-y-3">
            {incomeArray.length === 0 ? <p className="text-zinc-500">No income logged.</p> : 
              incomeArray.map((i: any) => (
                <div key={i.income_id} className="flex justify-between items-center p-3 border border-zinc-100 rounded-lg bg-zinc-50">
                  <div>
                    <p className="font-medium text-zinc-800">{i.source}</p>
                    <p className="text-xs text-zinc-500">{new Date(i.received_at).toLocaleDateString()}</p>
                  </div>
                  <span className="font-semibold text-emerald-600">+${parseFloat(i.amount).toFixed(2)}</span>
                </div>
              ))
            }
          </div>
        </div>
      </div>
    </div>
  );
}
