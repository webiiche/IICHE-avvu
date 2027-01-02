'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { Edit, Trash2, Calendar, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import EditEventDetails from '@/components/events/EditEventDetails';
import PageHeader from '@/components/PageHeader';
import { formatPortalDate } from '@/lib/portal-date';

export default function AdminEventsPage() {
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [selectedEvent, setSelectedEvent] = useState<any>(null);
    const supabase = createClient();
    const router = useRouter();

    useEffect(() => {
        checkAccess();
        loadEvents();
    }, []);

    async function checkAccess() {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return router.push('/login');

        const { data: profile } = await supabase
            .from('profiles')
            .select('is_admin, is_faculty, role')
            .eq('id', user.id)
            .single();

        if (!profile || (!profile.is_admin && !profile.is_faculty && profile.role !== 'super_admin' && profile.role !== 'faculty_advisor')) {
            toast.error('Access denied: Admin or Faculty only');
            return router.push('/dashboard');
        }
    }

    async function loadEvents() {
        const { data } = await supabase
            .from('events')
            .select(`
        *,
        committee:committees(name),
        proposer:profiles!events_proposed_by_fkey(name)
      `)
            .order('created_at', { ascending: false });

        setEvents(data || []);
    }

    async function handleDelete() {
        if (!selectedEvent) return;

        setLoading(true);
        try {
            // Delete associated tasks first

            // Delete EC approvals
            await supabase.from('ec_approvals').delete().eq('event_id', selectedEvent.id);

            // Delete event
            const { error } = await supabase
                .from('events')
                .delete()
                .eq('id', selectedEvent.id);

            if (error) throw error;

            toast.success('Event deleted successfully');
            setShowDeleteModal(false);
            setSelectedEvent(null);
            loadEvents();
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-mesh relative overflow-hidden">
            <DashboardAtmosphere />
            <PageHeader title="Admin - All Events" gradientTitle />

            <div className="max-w-7xl mx-auto px-4 py-8 relative z-10">
                <div className="glass rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50 border-b">
                                <tr>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Title</th>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Committee</th>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Proposer</th>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Date</th>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Status</th>
                                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {events.map((event) => (
                                    <tr key={event.id} className="border-b hover:bg-gray-50">
                                        <td className="py-3 px-4">
                                            <button type="button" onClick={() => setEditingId(event.id)} className="text-left font-medium text-gray-900 hover:underline">{event.title}</button>
                                            {event.description && (
                                                <p className="text-sm text-gray-600 line-clamp-1">{event.description}</p>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-sm text-gray-600">{event.committee?.name}</td>
                                        <td className="py-3 px-4 text-sm text-gray-600">{event.proposer?.name}</td>
                                        <td className="py-3 px-4 text-sm text-gray-600">
                                            {formatPortalDate(event.event_date || event.date)}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${event.status === 'active' ? 'bg-green-100 text-green-800' :
                                                event.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                                    event.status === 'pending_ec_approval' ? 'bg-blue-100 text-blue-800' :
                                                        event.status === 'rejected_by_head' ? 'bg-red-100 text-red-800' :
                                                            'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                {event.status.replace(/_/g, ' ').toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => setEditingId(event.id)}
                                                    className="text-blue-600 hover:text-blue-700 p-2 hover:bg-blue-50 rounded"
                                                    title="Edit event"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setSelectedEvent(event);
                                                        setShowDeleteModal(true);
                                                    }}
                                                    className="text-red-600 hover:text-red-700 p-2 hover:bg-red-50 rounded"
                                                    title="Delete event"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {events.length === 0 && (
                        <div className="text-center py-12 text-gray-500">
                            <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                            <p>No events found</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Modal */}
            {showDeleteModal && selectedEvent && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="glass-strong rounded-2xl p-6 max-w-md w-full">
                        <h2 className="text-xl font-bold text-red-600 mb-4">Delete Event</h2>
                        <p className="text-gray-700 mb-4">
                            Are you sure you want to delete <span className="font-bold">"{selectedEvent.title}"</span>?
                        </p>
                        <p className="text-sm text-red-600 mb-6">
                            This will permanently delete the event and all associated tasks. This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={handleDelete}
                                disabled={loading}
                                className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50"
                            >
                                {loading ? 'Deleting...' : 'Delete Event'}
                            </button>
                            <button
                                onClick={() => {
                                    setShowDeleteModal(false);
                                    setSelectedEvent(null);
                                }}
                                disabled={loading}
                                className="flex-1 bg-gray-200 text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-300 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {editingId && <EditEventDetails eventId={editingId} onClose={() => setEditingId(null)} onSaved={() => void loadEvents()} />}
        </div>
    );
}
