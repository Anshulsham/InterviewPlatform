import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../store/authSlice';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';
import {
    FaBolt, FaSignOutAlt, FaCalendarPlus, FaVideo, FaClock,
    FaUser, FaUsers, FaHistory, FaCopy, FaEnvelope, FaTrash
} from 'react-icons/fa';
import CandidateSelect from '../components/CandidateSelect';
import FeedbackModal from '../components/FeedbackModal';

const Dashboard = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { user } = useSelector((state) => state.auth);

    const [activeTab, setActiveTab] = useState('overview'); // overview, crm, history
    const [meetings, setMeetings] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedFeedbackMeeting, setSelectedFeedbackMeeting] = useState(null);

    // Form states
    const [scheduleForm, setScheduleForm] = useState({ title: '', candidateId: '', scheduledAt: '' });
    const [candidateForm, setCandidateForm] = useState({ firstName: '', lastName: '', email: '', phone: '', status: 'Sourced' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('All');

    // --- FETCH DATA ---
    const fetchData = async () => {
        setLoading(true);
        try {
            const [meetingsRes, candidatesRes] = await Promise.all([
                axiosClient.get('/meetings/my-meetings'),
                axiosClient.get('/candidates')
            ]);
            setMeetings(meetingsRes.data.meetings || []);
            setCandidates(candidatesRes.data.candidates || []);
        } catch (error) {
            console.error("Failed to fetch data", error);
            toast.error("Failed to load dashboard data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // --- ACTIONS ---
    const handleAddCandidate = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await axiosClient.post('/candidates', candidateForm);
            toast.success("Candidate Added!");
            setCandidateForm({ firstName: '', lastName: '', email: '', phone: '', status: 'Sourced' });
            fetchData();
        } catch {
            toast.error("Failed to add candidate");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSchedule = async (e) => {
        e.preventDefault();
        if (!scheduleForm.candidateId) {
            toast.error("Please select a candidate first");
            return;
        }
        setIsSubmitting(true);
        try {
            await axiosClient.post('/meetings/schedule', scheduleForm);
            toast.success("Meeting Scheduled & Invite Sent!");
            setScheduleForm({ title: '', candidateId: '', scheduledAt: '' });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to schedule");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLogout = () => dispatch(logoutUser());
    const handleJoin = (roomId) => navigate(`/room/${roomId}`);
    const copyLink = (roomId) => {
        const link = `${window.location.origin}/room/${roomId}`;
        navigator.clipboard.writeText(link);
        toast.success("Invite link copied!");
    };

    const handleManageSubscription = async () => {
        try {
            const response = await axiosClient.post('/billing/create-portal-session');
            if (response.data.url) {
                window.location.href = response.data.url;
            }
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to open billing portal');
        }
    };

    const upcomingMeetings = meetings.filter(m => new Date(m.scheduledAt) >= new Date() && m.status !== 'completed');
    const pastMeetings = meetings.filter(m => new Date(m.scheduledAt) < new Date() || m.status === 'completed');

    return (
        <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-blue-500/30">
            {/* NAVBAR */}
            <nav className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center border border-blue-500/30">
                            <FaBolt className="text-blue-500 text-sm" />
                        </div>
                        <span className="text-lg font-medium tracking-tight">Recruiter Dashboard</span>
                    </div>
                    <div className="flex items-center gap-6">
                        <div className="flex gap-4">
                            <button onClick={() => setActiveTab('overview')} className={`text-sm font-medium transition-colors ${activeTab === 'overview' ? 'text-blue-400' : 'text-zinc-400 hover:text-white'}`}>Overview</button>
                            <button onClick={() => setActiveTab('crm')} className={`text-sm font-medium transition-colors ${activeTab === 'crm' ? 'text-blue-400' : 'text-zinc-400 hover:text-white'}`}>Candidates CRM</button>
                            <button onClick={() => setActiveTab('history')} className={`text-sm font-medium transition-colors ${activeTab === 'history' ? 'text-blue-400' : 'text-zinc-400 hover:text-white'}`}>History</button>
                        </div>
                        <div className="h-6 w-px bg-zinc-800"></div>
                        <div className="text-right hidden sm:block">
                            <div className="text-sm font-medium text-white">{user?.firstName}</div>
                            <div className="text-xs text-zinc-500">{user?.emailId}</div>
                        </div>
                        <button onClick={handleManageSubscription} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors text-xs font-medium" title="Manage Subscription">
                            💳
                        </button>
                        <button onClick={handleLogout} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors" title="Logout">
                            <FaSignOutAlt />
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-7xl mx-auto px-6 py-10">
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                        {/* SCHEDULE FORM */}
                        <div className="lg:col-span-1 space-y-6">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight mb-2">Schedule Interview</h2>
                                <p className="text-zinc-400 text-sm">Select a candidate and set a time.</p>
                            </div>
                            <form onSubmit={handleSchedule} className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl shadow-xl space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Meeting Title</label>
                                    <input type="text" placeholder="e.g. Technical Screen" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500" value={scheduleForm.title} onChange={e => setScheduleForm({ ...scheduleForm, title: e.target.value })} required />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Candidate</label>
                                    <CandidateSelect
                                        candidates={candidates}
                                        value={scheduleForm.candidateId}
                                        onChange={(id) => setScheduleForm({ ...scheduleForm, candidateId: id })}
                                        onAddNew={() => setActiveTab('crm')}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider ml-1">Date & Time</label>
                                    <input type="datetime-local" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500 scheme-dark" value={scheduleForm.scheduledAt} onChange={e => setScheduleForm({ ...scheduleForm, scheduledAt: e.target.value })} required />
                                </div>
                                <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-blue-900/20 mt-2">
                                    {isSubmitting ? 'Scheduling...' : 'Schedule & Invite'}
                                </button>
                            </form>
                        </div>

                        {/* UPCOMING MEETINGS */}
                        <div className="lg:col-span-2 space-y-6">
                            <h2 className="text-2xl font-semibold tracking-tight mb-2">Upcoming Interviews</h2>
                            {loading ? <div className="text-zinc-500">Loading...</div> : upcomingMeetings.length === 0 ? (
                                <div className="h-64 flex flex-col items-center justify-center border border-zinc-800 border-dashed rounded-2xl bg-zinc-900/20 text-zinc-500">
                                    <p>No upcoming interviews.</p>
                                </div>
                            ) : (
                                <div className="grid gap-4">
                                    {upcomingMeetings.map(m => (
                                        <div key={m._id} className="bg-zinc-900/50 border border-zinc-800 p-5 rounded-2xl flex items-center justify-between gap-4">
                                            <div>
                                                <h3 className="font-semibold text-lg text-white">{m.title}</h3>
                                                <div className="flex gap-4 text-sm text-zinc-400 mt-1">
                                                    <span className="flex items-center gap-1"><FaClock /> {new Date(m.scheduledAt).toLocaleString()}</span>
                                                    <span className="flex items-center gap-1"><FaUser /> {m.candidateId?.firstName} {m.candidateId?.lastName}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => copyLink(m.roomId)} className="p-2.5 text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-xl"><FaCopy /></button>
                                                <button onClick={() => handleJoin(m.roomId)} className="bg-blue-600 hover:bg-blue-500 px-5 py-2.5 rounded-xl font-medium flex items-center gap-2"><FaVideo /> Start</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'crm' && (
                    <div className="space-y-6">
                        <div className="flex flex-col md:flex-row justify-between items-end gap-4">
                            <div>
                                <h2 className="text-2xl font-semibold tracking-tight mb-2">Candidates CRM</h2>
                                <p className="text-zinc-400 text-sm">Manage your candidate pipeline.</p>
                            </div>
                            <div className="flex gap-2 w-full md:w-auto">
                                <input
                                    type="text"
                                    placeholder="Search by name or email..."
                                    className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white w-full md:w-64"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                                <select
                                    className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Sourced">Sourced</option>
                                    <option value="Screening">Screening</option>
                                    <option value="Interviewing">Interviewing</option>
                                    <option value="Offered">Offered</option>
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                            {/* ADD CANDIDATE */}
                            <div className="lg:col-span-1 bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl h-fit">
                                <h3 className="font-semibold mb-4 text-lg">Add Candidate</h3>
                                <form onSubmit={handleAddCandidate} className="space-y-4">
                                    <input type="text" placeholder="First Name" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm" value={candidateForm.firstName} onChange={e => setCandidateForm({ ...candidateForm, firstName: e.target.value })} required />
                                    <input type="text" placeholder="Last Name" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm" value={candidateForm.lastName} onChange={e => setCandidateForm({ ...candidateForm, lastName: e.target.value })} />
                                    <input type="email" placeholder="Email" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm" value={candidateForm.email} onChange={e => setCandidateForm({ ...candidateForm, email: e.target.value })} required />
                                    <select className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm" value={candidateForm.status} onChange={e => setCandidateForm({ ...candidateForm, status: e.target.value })}>
                                        <option value="Sourced">Sourced</option>
                                        <option value="Screening">Screening</option>
                                        <option value="Interviewing">Interviewing</option>
                                        <option value="Offered">Offered</option>
                                    </select>
                                    <button type="submit" disabled={isSubmitting} className="w-full bg-zinc-100 hover:bg-white text-black font-medium py-2.5 rounded-xl transition-all">Add Candidate</button>
                                </form>
                            </div>
                            {/* LIST */}
                            <div className="lg:col-span-3">
                                <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-zinc-800/50 text-zinc-400">
                                            <tr>
                                                <th className="px-6 py-4 font-medium">Name</th>
                                                <th className="px-6 py-4 font-medium">Email</th>
                                                <th className="px-6 py-4 font-medium">Status</th>
                                                <th className="px-6 py-4 font-medium">Added</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-800/50">
                                            {candidates
                                                .filter(c => filterStatus === 'All' || c.status === filterStatus)
                                                .filter(c =>
                                                    c.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                                    c.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                                    c.email.toLowerCase().includes(searchTerm.toLowerCase())
                                                )
                                                .map(c => (
                                                    <tr key={c._id} className="hover:bg-zinc-800/30 transition-colors">
                                                        <td className="px-6 py-4 font-medium text-white">{c.firstName} {c.lastName}</td>
                                                        <td className="px-6 py-4 text-zinc-400">{c.email}</td>
                                                        <td className="px-6 py-4"><span className="px-2 py-1 bg-zinc-800 rounded-full text-xs text-zinc-300 border border-zinc-700">{c.status}</span></td>
                                                        <td className="px-6 py-4 text-zinc-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                                                    </tr>
                                                ))}
                                            {candidates.length === 0 && (
                                                <tr><td colSpan="4" className="text-center py-8 text-zinc-500">No candidates added yet.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="space-y-6">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight mb-2">Interview History</h2>
                            <p className="text-zinc-400 text-sm">Past interviews and logged feedback.</p>
                        </div>
                        <div className="grid gap-4">
                            {pastMeetings.length === 0 ? <p className="text-zinc-500">No past interviews.</p> : pastMeetings.map(m => (
                                <div key={m._id} className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl flex flex-col md:flex-row justify-between gap-6">
                                    <div>
                                        <h3 className="font-semibold text-lg text-white mb-1">{m.title}</h3>
                                        <p className="text-sm text-zinc-400 mb-4">{new Date(m.scheduledAt).toLocaleString()}</p>
                                        <div className="flex gap-4">
                                            <span className="text-sm px-3 py-1 bg-blue-500/10 text-blue-400 rounded-lg border border-blue-500/20">
                                                Candidate: {m.candidateId?.firstName} {m.candidateId?.lastName}
                                            </span>
                                            <span className={`text-sm px-3 py-1 rounded-lg border ${m.status === 'completed' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>
                                                {m.status}
                                            </span>
                                        </div>
                                    </div>
                                    {m.feedback && m.feedback.rating ? (
                                        <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 max-w-sm flex-1 flex flex-col justify-between gap-3">
                                            <div>
                                                <div className="flex items-center gap-1 text-amber-500 mb-1.5">
                                                    {'★'.repeat(Number(m.feedback.rating) || 0)}
                                                    {'☆'.repeat(5 - (Number(m.feedback.rating) || 0))}
                                                    <span className="text-xs text-zinc-400 ml-1">({m.feedback.rating}/5)</span>
                                                </div>
                                                <p className="text-xs text-zinc-400 truncate"><strong>Focus:</strong> {m.feedback.technicalSkills || 'N/A'}</p>
                                            </div>
                                            <button
                                                onClick={() => setSelectedFeedbackMeeting(m)}
                                                className="w-full py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 rounded-lg text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors flex items-center justify-center gap-1.5"
                                            >
                                                <span>View Official Dossier</span>
                                                <span>→</span>
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 border-dashed max-w-sm flex-1 flex items-center justify-center text-zinc-500 text-sm">
                                            No feedback submitted
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </main>

            {/* Render Official Feedback Portal Popup */}
            <FeedbackModal
                meeting={selectedFeedbackMeeting}
                onClose={() => setSelectedFeedbackMeeting(null)}
            />
        </div>
    );
};

export default Dashboard;
