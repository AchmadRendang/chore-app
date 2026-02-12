import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import TaskDetailModal from '../components/Chores/TaskDetailModal';
import ChoreForm from '../components/Chores/ChoreForm';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayPage() {
  const { apiFetch, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState(null);
  const [editingChore, setEditingChore] = useState(null);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    loadToday();
  }, []);

  async function loadToday() {
    setLoading(true);
    try {
      const month = today.getMonth() + 1;
      const year = today.getFullYear();
      const data = await apiFetch(`/chores?month=${month}&year=${year}`);
      const todayInstances = data.filter((inst) => inst.date === todayStr);
      setInstances(
        user?.role === 'admin'
          ? todayInstances
          : todayInstances.filter((inst) => inst.assigned_to === user?.id)
      );
    } catch (err) {
      console.error('Failed to load tasks:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggle(instanceId) {
    try {
      await apiFetch(`/chores/instances/${instanceId}/toggle`, { method: 'PATCH' });
      await loadToday();
    } catch (err) {
      console.error('Failed to toggle:', err);
    }
  }

  async function handleDelete(choreId) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await apiFetch(`/chores/${choreId}`, { method: 'DELETE' });
      setSelectedTask(null);
      await loadToday();
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  }

  function handleEdit(task) {
    setSelectedTask(null);
    setEditingChore(task);
  }

  function handleChoreSaved() {
    setEditingChore(null);
    loadToday();
  }

  // Refresh selected task after data reload
  useEffect(() => {
    if (selectedTask) {
      const updated = instances.find((i) => i.instance_id === selectedTask.instance_id);
      if (updated) setSelectedTask(updated);
    }
  }, [instances]);

  const pending = instances.filter((i) => i.status === 'pending');
  const completed = instances.filter((i) => i.status === 'completed');
  const progressPercent = instances.length > 0 ? (completed.length / instances.length) * 100 : 0;

  return (
    <div className="flex-1 p-6 overflow-auto animate-fade-in">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            {getGreeting()}, {user?.display_name?.split(' ')[0]}
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            {DAY_NAMES[today.getDay()]}, {MONTH_NAMES[today.getMonth()]} {today.getDate()}, {today.getFullYear()}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <svg className="animate-spin w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              <span className="text-sm text-gray-400">Loading tasks...</span>
            </div>
          </div>
        ) : instances.length === 0 ? (
          <div className="text-center py-16 animate-scale-in">
            <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-5">
              <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-gray-500 text-lg font-semibold">No tasks for today</p>
            <p className="text-gray-400 text-sm mt-1">Enjoy your free day!</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Progress summary card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-gray-700">
                  {completed.length} of {instances.length} completed
                </span>
                <span className="text-sm font-bold text-gray-900">{Math.round(progressPercent)}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-2.5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 progress-fill"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              {progressPercent === 100 && (
                <p className="text-xs text-emerald-600 font-medium mt-2 animate-slide-up">All tasks completed!</p>
              )}
            </div>

            {/* Pending */}
            {pending.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
                  To Do ({pending.length})
                </h3>
                <div className="space-y-2">
                  {pending.map((inst) => (
                    <TaskRow
                      key={inst.instance_id}
                      inst={inst}
                      canToggle={isAdmin || inst.assigned_to === user?.id}
                      onToggle={handleToggle}
                      onClick={() => setSelectedTask(inst)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Completed */}
            {completed.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                  Completed ({completed.length})
                </h3>
                <div className="space-y-2">
                  {completed.map((inst) => (
                    <TaskRow
                      key={inst.instance_id}
                      inst={inst}
                      canToggle={isAdmin || inst.assigned_to === user?.id}
                      onToggle={handleToggle}
                      onClick={() => setSelectedTask(inst)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onToggle={async (id) => { await handleToggle(id); }}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}

      {editingChore && (
        <ChoreForm
          initialDate={todayStr}
          editingChore={editingChore}
          onClose={() => setEditingChore(null)}
          onSaved={handleChoreSaved}
        />
      )}
    </div>
  );
}

function TaskRow({ inst, canToggle, onToggle, onClick }) {
  const isCompleted = inst.status === 'completed';

  return (
    <div className="flex items-start gap-3 p-4 bg-white rounded-xl border border-gray-200 card-hover cursor-pointer" onClick={onClick}>
      {/* Checkbox */}
      {canToggle ? (
        <button
          onClick={(e) => { e.stopPropagation(); onToggle(inst.instance_id); }}
          className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
            isCompleted
              ? 'bg-green-500 border-green-500 text-white animate-checkmark'
              : 'border-gray-300 hover:border-blue-400 hover:shadow-sm'
          }`}
        >
          {isCompleted && (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
      ) : (
        <div
          className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${
            isCompleted
              ? 'bg-green-500 border-green-500 text-white'
              : 'border-gray-200'
          }`}
        >
          {isCompleted && (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`font-medium text-sm ${isCompleted ? 'line-through text-gray-400' : 'text-gray-900'}`}>
          {inst.title}
        </p>
        {inst.description && (
          <p className="text-xs text-gray-500 mt-0.5">{inst.description}</p>
        )}
        <div className="flex items-center gap-3 mt-2">
          {inst.assignee_name && (
            <div className="flex items-center gap-1.5">
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold shadow-sm"
                style={{ backgroundColor: inst.assignee_color || '#3b82f6' }}
              >
                {inst.assignee_name.charAt(0).toUpperCase()}
              </span>
              <span className="text-xs text-gray-500">{inst.assignee_name}</span>
            </div>
          )}
          {inst.is_recurring === 1 && (
            <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-medium">
              {inst.recurrence_type}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
