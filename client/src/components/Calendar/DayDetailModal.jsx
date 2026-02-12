import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import TaskDetailModal from '../Chores/TaskDetailModal';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function DayDetailModal({ date, instances, onClose, onToggle, onAddChore, onEditChore, onDeleteChore }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [selectedTask, setSelectedTask] = useState(null);

  useEffect(() => {
    if (selectedTask) {
      const updated = instances.find((i) => i.instance_id === selectedTask.instance_id);
      if (updated) setSelectedTask(updated);
    }
  }, [instances]);

  const d = new Date(date + 'T00:00:00');
  const dayName = DAY_NAMES[d.getDay()];
  const monthName = MONTH_NAMES[d.getMonth()];

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col animate-scale-in" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">{dayName}</h3>
            <p className="text-sm text-gray-400">{monthName} {d.getDate()}, {d.getFullYear()}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Chore list */}
        <div className="flex-1 overflow-auto p-6">
          {instances.length === 0 ? (
            <div className="text-center py-10">
              <svg className="w-12 h-12 text-gray-200 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p className="text-gray-400 font-medium">No tasks scheduled</p>
              <p className="text-gray-300 text-sm mt-1">This day is free</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {instances.map((inst) => (
                <div
                  key={inst.instance_id}
                  className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all cursor-pointer"
                  onClick={() => setSelectedTask(inst)}
                >
                  {/* Checkbox - only for admin or assignee */}
                  {(isAdmin || inst.assigned_to === user?.id) ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); onToggle(inst.instance_id); }}
                      className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                        inst.status === 'completed'
                          ? 'bg-green-500 border-green-500 text-white animate-checkmark'
                          : 'border-gray-300 hover:border-blue-400 hover:shadow-sm'
                      }`}
                    >
                      {inst.status === 'completed' && (
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  ) : (
                    <div
                      className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${
                        inst.status === 'completed'
                          ? 'bg-green-500 border-green-500 text-white'
                          : 'border-gray-200'
                      }`}
                    >
                      {inst.status === 'completed' && (
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  )}

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium text-sm ${inst.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {inst.title}
                    </p>
                    {inst.description && (
                      <p className="text-xs text-gray-500 mt-0.5">{inst.description}</p>
                    )}
                    {inst.assignee_name && (
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <span
                          className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[8px] font-bold shadow-sm"
                          style={{ backgroundColor: inst.assignee_color || '#3b82f6' }}
                        >
                          {inst.assignee_name.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-xs text-gray-500">{inst.assignee_name}</span>
                      </div>
                    )}
                    {inst.is_recurring === 1 && (
                      <span className="inline-block mt-1.5 text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-medium">
                        {inst.recurrence_type}
                      </span>
                    )}
                  </div>

                  {/* Actions - admin only */}
                  {isAdmin && (
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        onClick={(e) => { e.stopPropagation(); onEditChore(inst); }}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); onDeleteChore(inst.chore_id); }}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer - admin only */}
        {isAdmin && (
          <div className="px-6 py-4 border-t border-gray-100">
            <button
              onClick={onAddChore}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Task
            </button>
          </div>
        )}
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onToggle={(id) => { onToggle(id); }}
          onEdit={(task) => { setSelectedTask(null); onEditChore(task); }}
          onDelete={(choreId) => { setSelectedTask(null); onDeleteChore(choreId); }}
        />
      )}
    </div>
  );
}
