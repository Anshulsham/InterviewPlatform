import React, { useState } from 'react';
import { FaTimes, FaEnvelope, FaStar, FaUserTie, FaCheckCircle, FaSpinner } from 'react-icons/fa';
import axiosClient from '../utils/axiosClient';
import toast from 'react-hot-toast';

const FeedbackModal = ({ meeting, onClose }) => {
    const [recipientEmail, setRecipientEmail] = useState('');
    const [sending, setSending] = useState(false);

    if (!meeting) return null;

    const candidate = meeting.candidateId || {};
    const feedback = meeting.feedback || {};
    const rating = Number(feedback.rating) || 0;

    const handleSendProof = async (e) => {
        e.preventDefault();
        if (!recipientEmail) {
            toast.error("Please enter a valid email address");
            return;
        }

        setSending(true);
        try {
            await axiosClient.post(`/meetings/${meeting._id}/send-proof`, { recipientEmail });
            toast.success("Official audit proof dispatched successfully!");
            setRecipientEmail('');
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to dispatch audit proof");
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm animate-in fade-in duration-200">
            {/* Modal Container */}
            <div 
                className="bg-zinc-900 border border-zinc-800 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/50">
                    <div className="flex items-center gap-2.5">
                        <FaUserTie className="text-blue-500 text-lg" />
                        <div>
                            <h3 className="font-semibold text-white text-base leading-tight">Official Assessment Dossier</h3>
                            <p className="text-xs text-zinc-500">Meeting Reference: {meeting.title}</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                        title="Close Modal"
                    >
                        <FaTimes />
                    </button>
                </div>

                {/* Body Content (Scrollable) */}
                <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar flex-1 text-sm">
                    {/* Section 1: Candidate Overview */}
                    <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/80">
                        <h4 className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                            <span>1. Candidate Profile</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-zinc-300">
                            <div>
                                <span className="text-zinc-500 block text-xs">Full Name</span>
                                <span className="font-medium text-white">{candidate.firstName} {candidate.lastName}</span>
                            </div>
                            <div>
                                <span className="text-zinc-500 block text-xs">Email Address</span>
                                <span>{candidate.email || 'N/A'}</span>
                            </div>
                            <div>
                                <span className="text-zinc-500 block text-xs">Phone Number</span>
                                <span>{candidate.phone || 'N/A'}</span>
                            </div>
                            <div>
                                <span className="text-zinc-500 block text-xs">Pipeline Status</span>
                                <span className="inline-block px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-300 font-medium mt-0.5">
                                    {candidate.status || 'N/A'}
                                </span>
                            </div>
                            {candidate.resumeUrl && (
                                <div className="md:col-span-2 pt-1.5">
                                    <a 
                                        href={candidate.resumeUrl} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        className="text-xs text-blue-500 hover:text-blue-400 font-medium underline underline-offset-2 inline-flex items-center gap-1"
                                    >
                                        <span>View Verified Resume Document</span>
                                        <span>↗</span>
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Section 2: Host Credentials */}
                    <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/80">
                        <h4 className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                            <span>2. Interviewer Verification</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-zinc-300">
                            <div>
                                <span className="text-zinc-500 block text-xs">Evaluator Identity</span>
                                <span className="font-medium text-white">
                                    {meeting.recruiterId ? `${meeting.recruiterId.firstName} ${meeting.recruiterId.lastName || ''}` : 'Host Recruiter'}
                                </span>
                            </div>
                            <div>
                                <span className="text-zinc-500 block text-xs">Official Host Account</span>
                                <span className="text-zinc-400">
                                    {meeting.recruiterId?.email || meeting.recruiterId?.emailId || 'N/A'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Detailed Feedback */}
                    <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/80 space-y-4">
                        <h4 className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <span>3. Logged Interview Assessment</span>
                        </h4>

                        <div>
                            <span className="text-zinc-500 block text-xs mb-1">Overall Rating Score</span>
                            <div className="flex items-center gap-1 text-base text-amber-500">
                                {[...Array(5)].map((_, i) => (
                                    <FaStar key={i} className={i < rating ? 'text-amber-500' : 'text-zinc-700'} />
                                ))}
                                <span className="text-xs font-medium text-zinc-400 ml-1.5">({rating}/5 Stars)</span>
                            </div>
                        </div>

                        <div>
                            <span className="text-zinc-500 block text-xs mb-0.5">Verified Technical Skills</span>
                            <p className="text-zinc-200 font-medium">{feedback.technicalSkills || 'None specified'}</p>
                        </div>

                        <div>
                            <span className="text-zinc-500 block text-xs mb-1">Assessment Notes & Evaluation Summary</span>
                            <div className="bg-zinc-900 p-3.5 rounded-lg border border-zinc-800 text-zinc-300 whitespace-pre-line break-words leading-relaxed text-xs">
                                {feedback.comments || 'No written evaluation notes recorded.'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Section: Audit Dispatch Form */}
                <div className="p-4 border-t border-zinc-800 bg-zinc-950/80">
                    <form onSubmit={handleSendProof} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                        <div className="flex-1">
                            <label className="block text-[11px] font-medium text-zinc-500 uppercase tracking-wider mb-1">
                                Disclose Evaluation Proof (Email Audit)
                            </label>
                            <div className="relative">
                                <FaEnvelope className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600 text-xs" />
                                <input 
                                    type="email" 
                                    placeholder="Enter stakeholder email (e.g., hr@company.com)" 
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs outline-none focus:border-blue-500/50 text-white placeholder-zinc-600"
                                    value={recipientEmail}
                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                />
                            </div>
                        </div>
                        <button 
                            type="submit" 
                            disabled={sending}
                            className="bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-medium px-5 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 self-end sm:self-auto shrink-0 h-[34px] border border-blue-500/20"
                        >
                            {sending ? (
                                <>
                                    <FaSpinner className="animate-spin text-xs" />
                                    <span>Dispatching...</span>
                                </>
                            ) : (
                                <>
                                    <FaCheckCircle className="text-xs" />
                                    <span>Send Official Proof</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default FeedbackModal;
