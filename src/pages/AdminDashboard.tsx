import { useState, useEffect } from 'react';
import { Trash2, Plus, Film, Dumbbell, BookOpen, Pill } from 'lucide-react';

export default function AdminDashboard({ user }: { user: any }) {
  const [activeTab, setActiveTab] = useState('movies');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [movieForm, setMovieForm] = useState({ title: '', genre: '', imdb_rating: '', duration_minutes: '', release_year: '' });
  const [workoutForm, setWorkoutForm] = useState({ workout_name: '', muscle_group: '', equipment: '', workout_type: 'Strength' });
  const [classForm, setClassForm] = useState({ course_name: '', course_code: '', credit: '', class_type: 'Lecture', room_number: '', building_name: '' });
  const [medicineForm, setMedicineForm] = useState({ medicine_name: '', medicine_type: 'Tablet', description: '' });

  useEffect(() => {
    fetchItems();
  }, [activeTab]);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/${activeTab}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch items');
      const data = await res.json();
      setItems(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number, idField: string) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/${activeTab}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Failed to delete item');
      
      setSuccess('Item deleted successfully');
      fetchItems();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleAddMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/movies', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(movieForm)
      });
      
      if (!res.ok) throw new Error('Failed to add movie');
      
      setSuccess('Movie added successfully');
      setMovieForm({ title: '', genre: '', imdb_rating: '', duration_minutes: '', release_year: '' });
      fetchItems();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleAddWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/workouts', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(workoutForm)
      });
      
      if (!res.ok) throw new Error('Failed to add workout');
      
      setSuccess('Workout added successfully');
      setWorkoutForm({ workout_name: '', muscle_group: '', equipment: '', workout_type: 'Strength' });
      fetchItems();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/classes', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(classForm)
      });
      
      if (!res.ok) throw new Error('Failed to add class');
      
      setSuccess('Class added successfully');
      setClassForm({ course_name: '', course_code: '', credit: '', class_type: 'Lecture', room_number: '', building_name: '' });
      fetchItems();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/medicines', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(medicineForm)
      });
      
      if (!res.ok) throw new Error('Failed to add medicine');
      
      setSuccess('Medicine added successfully');
      setMedicineForm({ medicine_name: '', medicine_type: 'Tablet', description: '' });
      fetchItems();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
      setTimeout(() => setError(''), 3000);
    }
  };

  const tabs = [
    { id: 'movies', name: 'Movies', icon: Film },
    { id: 'workouts', name: 'Workouts', icon: Dumbbell },
    { id: 'classes', name: 'Classes', icon: BookOpen },
    { id: 'medicines', name: 'Medicines', icon: Pill },
  ];

  if (user?.role !== 'admin') {
    return <div className="p-6 text-center text-red-500">Access Denied. Admin privileges required.</div>;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-800">Admin Dashboard</h1>
      </div>

      {error && <div className="p-4 bg-red-50 text-red-600 rounded-lg">{error}</div>}
      {success && <div className="p-4 bg-emerald-50 text-emerald-600 rounded-lg">{success}</div>}

      <div className="flex space-x-2 border-b border-zinc-200">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center px-4 py-2 border-b-2 transition-colors ${
                activeTab === tab.id 
                  ? 'border-emerald-500 text-emerald-600' 
                  : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
              }`}
            >
              <Icon size={18} className="mr-2" />
              {tab.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-6">
            <h2 className="text-lg font-semibold mb-4">Add New {tabs.find(t => t.id === activeTab)?.name.slice(0, -1)}</h2>
            
            {activeTab === 'movies' && (
              <form onSubmit={handleAddMovie} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Title</label>
                  <input type="text" required value={movieForm.title} onChange={e => setMovieForm({...movieForm, title: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Genre</label>
                  <input type="text" value={movieForm.genre} onChange={e => setMovieForm({...movieForm, genre: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Rating</label>
                    <input type="number" step="0.1" value={movieForm.imdb_rating} onChange={e => setMovieForm({...movieForm, imdb_rating: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Duration (min)</label>
                    <input type="number" value={movieForm.duration_minutes} onChange={e => setMovieForm({...movieForm, duration_minutes: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Release Year</label>
                  <input type="number" value={movieForm.release_year} onChange={e => setMovieForm({...movieForm, release_year: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <button type="submit" className="w-full flex items-center justify-center p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                  <Plus size={20} className="mr-2" /> Add Movie
                </button>
              </form>
            )}

            {activeTab === 'workouts' && (
              <form onSubmit={handleAddWorkout} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Workout Name</label>
                  <input type="text" required value={workoutForm.workout_name} onChange={e => setWorkoutForm({...workoutForm, workout_name: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Muscle Group</label>
                  <input type="text" value={workoutForm.muscle_group} onChange={e => setWorkoutForm({...workoutForm, muscle_group: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Equipment</label>
                  <input type="text" value={workoutForm.equipment} onChange={e => setWorkoutForm({...workoutForm, equipment: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Type</label>
                  <select value={workoutForm.workout_type} onChange={e => setWorkoutForm({...workoutForm, workout_type: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500">
                    <option value="Strength">Strength</option>
                    <option value="Cardio">Cardio</option>
                    <option value="Flexibility">Flexibility</option>
                    <option value="Balance">Balance</option>
                  </select>
                </div>
                <button type="submit" className="w-full flex items-center justify-center p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                  <Plus size={20} className="mr-2" /> Add Workout
                </button>
              </form>
            )}

            {activeTab === 'classes' && (
              <form onSubmit={handleAddClass} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Course Name</label>
                  <input type="text" required value={classForm.course_name} onChange={e => setClassForm({...classForm, course_name: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Course Code</label>
                    <input type="text" required value={classForm.course_code} onChange={e => setClassForm({...classForm, course_code: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Credit</label>
                    <input type="number" required value={classForm.credit} onChange={e => setClassForm({...classForm, credit: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Class Type</label>
                  <select value={classForm.class_type} onChange={e => setClassForm({...classForm, class_type: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500">
                    <option value="Lecture">Lecture</option>
                    <option value="Lab">Lab</option>
                    <option value="Tutorial">Tutorial</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Room</label>
                    <input type="text" value={classForm.room_number} onChange={e => setClassForm({...classForm, room_number: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Building</label>
                    <input type="text" value={classForm.building_name} onChange={e => setClassForm({...classForm, building_name: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                  </div>
                </div>
                <button type="submit" className="w-full flex items-center justify-center p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                  <Plus size={20} className="mr-2" /> Add Class
                </button>
              </form>
            )}

            {activeTab === 'medicines' && (
              <form onSubmit={handleAddMedicine} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Medicine Name</label>
                  <input type="text" required value={medicineForm.medicine_name} onChange={e => setMedicineForm({...medicineForm, medicine_name: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Type</label>
                  <select value={medicineForm.medicine_type} onChange={e => setMedicineForm({...medicineForm, medicine_type: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500">
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Inhaler">Inhaler</option>
                    <option value="Drops">Drops</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
                  <textarea value={medicineForm.description} onChange={e => setMedicineForm({...medicineForm, description: e.target.value})} className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" rows={3}></textarea>
                </div>
                <button type="submit" className="w-full flex items-center justify-center p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                  <Plus size={20} className="mr-2" /> Add Medicine
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-zinc-500">Loading...</div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center text-zinc-500">No items found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200">
                      {activeTab === 'movies' && (
                        <>
                          <th className="p-4 font-medium text-zinc-600">Title</th>
                          <th className="p-4 font-medium text-zinc-600">Genre</th>
                          <th className="p-4 font-medium text-zinc-600">Rating</th>
                          <th className="p-4 font-medium text-zinc-600">Year</th>
                        </>
                      )}
                      {activeTab === 'workouts' && (
                        <>
                          <th className="p-4 font-medium text-zinc-600">Name</th>
                          <th className="p-4 font-medium text-zinc-600">Type</th>
                          <th className="p-4 font-medium text-zinc-600">Muscle Group</th>
                          <th className="p-4 font-medium text-zinc-600">Equipment</th>
                        </>
                      )}
                      {activeTab === 'classes' && (
                        <>
                          <th className="p-4 font-medium text-zinc-600">Course</th>
                          <th className="p-4 font-medium text-zinc-600">Code</th>
                          <th className="p-4 font-medium text-zinc-600">Type</th>
                          <th className="p-4 font-medium text-zinc-600">Credits</th>
                        </>
                      )}
                      {activeTab === 'medicines' && (
                        <>
                          <th className="p-4 font-medium text-zinc-600">Name</th>
                          <th className="p-4 font-medium text-zinc-600">Type</th>
                          <th className="p-4 font-medium text-zinc-600">Description</th>
                        </>
                      )}
                      <th className="p-4 font-medium text-zinc-600 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index} className="border-b border-zinc-100 hover:bg-zinc-50">
                        {activeTab === 'movies' && (
                          <>
                            <td className="p-4 font-medium text-zinc-800">{item.title}</td>
                            <td className="p-4 text-zinc-600">{item.genre}</td>
                            <td className="p-4 text-zinc-600">{item.imdb_rating}</td>
                            <td className="p-4 text-zinc-600">{item.release_year}</td>
                            <td className="p-4 text-right">
                              <button onClick={() => handleDelete(item.watch_id, 'watch_id')} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </>
                        )}
                        {activeTab === 'workouts' && (
                          <>
                            <td className="p-4 font-medium text-zinc-800">{item.workout_name}</td>
                            <td className="p-4 text-zinc-600">{item.workout_type}</td>
                            <td className="p-4 text-zinc-600">{item.muscle_group}</td>
                            <td className="p-4 text-zinc-600">{item.equipment}</td>
                            <td className="p-4 text-right">
                              <button onClick={() => handleDelete(item.workout_id, 'workout_id')} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </>
                        )}
                        {activeTab === 'classes' && (
                          <>
                            <td className="p-4 font-medium text-zinc-800">{item.course_name}</td>
                            <td className="p-4 text-zinc-600">{item.course_code}</td>
                            <td className="p-4 text-zinc-600">{item.class_type}</td>
                            <td className="p-4 text-zinc-600">{item.credit}</td>
                            <td className="p-4 text-right">
                              <button onClick={() => handleDelete(item.class_id, 'class_id')} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </>
                        )}
                        {activeTab === 'medicines' && (
                          <>
                            <td className="p-4 font-medium text-zinc-800">{item.medicine_name}</td>
                            <td className="p-4 text-zinc-600">{item.medicine_type}</td>
                            <td className="p-4 text-zinc-600 truncate max-w-xs">{item.description}</td>
                            <td className="p-4 text-right">
                              <button onClick={() => handleDelete(item.medicine_id, 'medicine_id')} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
