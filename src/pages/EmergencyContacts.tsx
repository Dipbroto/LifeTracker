import React, { useState, useEffect } from 'react';

export default function EmergencyContacts({ user }: { user: any }) {
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    full_name: '',
    relationship: '',
    phone_number: '',
    blood_type: '',
    email: '',
    address: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/emergency-contacts/${user.user_id}`);
      const data = await res.json();
      setContacts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/emergency-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          ...formData
        })
      });
      setFormData({ full_name: '', relationship: '', phone_number: '', blood_type: '', email: '', address: '' });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Emergency Contacts</h1>
        <p className="text-zinc-500 mt-2">Keep your important contacts safe and accessible.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Add New Contact</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Full Name</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.full_name}
                onChange={e => setFormData({...formData, full_name: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Relationship</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.relationship}
                onChange={e => setFormData({...formData, relationship: e.target.value})}
                placeholder="e.g. Parent, Sibling, Friend"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Phone Number</label>
              <input 
                type="tel" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.phone_number}
                onChange={e => setFormData({...formData, phone_number: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Blood Type</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.blood_type}
                onChange={e => setFormData({...formData, blood_type: e.target.value})}
              >
                <option value="">Select...</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
              <input 
                type="email" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Address</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.address}
                onChange={e => setFormData({...formData, address: e.target.value})}
              />
            </div>
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
          >
            Add Contact
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Your Contacts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contacts.length === 0 ? (
            <p className="text-zinc-500 col-span-full">No emergency contacts added yet.</p>
          ) : (
            contacts.map((c, i) => (
              <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-lg text-zinc-800">{c.full_name}</h3>
                    {c.blood_type && (
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700">
                        {c.blood_type}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-zinc-500 mt-1">{c.relationship}</p>
                </div>
                <div className="mt-4 space-y-2 text-sm text-zinc-700">
                  {c.phone_number && (
                    <div className="flex justify-between">
                      <span className="font-medium">Phone:</span>
                      <span>{c.phone_number}</span>
                    </div>
                  )}
                  {c.email && (
                    <div className="flex justify-between">
                      <span className="font-medium">Email:</span>
                      <span>{c.email}</span>
                    </div>
                  )}
                  {c.address && (
                    <div className="flex justify-between">
                      <span className="font-medium">Address:</span>
                      <span>{c.address}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
