import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axiosClient from '../utils/axiosClient';

const CandidateProfile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [candidate, setCandidate] = useState(null);
    const [history, setHistory] = useState([]);

    useEffect(() => {
        const fetchCandidate = async () => {
            try {
                const { data } = await axiosClient.get(`/candidates/${id}`);
                setCandidate(data.candidate);
                setHistory(data.history || []);
            } catch (error) {
                console.error("Failed to fetch candidate", error);
            }
        };
        fetchCandidate();
    }, [id]);

    if (!candidate) return <div className="p-10 text-white">Loading...</div>;

    return (
        <div className="min-h-screen bg-zinc-950 text-white p-10">
            <button onClick={() => navigate('/dashboard')} className="mb-6 text-zinc-400 hover:text-white">← Back to Dashboard</button>
            <h1 className="text-3xl font-bold">{candidate.firstName} {candidate.lastName}</h1>
            <p className="text-zinc-400 mt-2">{candidate.email} | {candidate.phone}</p>
            <div className="mt-6 inline-block bg-zinc-800 px-3 py-1 rounded-full text-sm">Status: {candidate.status}</div>
            
            <div className="mt-10 bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
                <h2 className="text-xl font-semibold mb-4">Resume</h2>
                {candidate.resumeUrl ? (
                    <a href={candidate.resumeUrl} target="_blank" rel="noreferrer" className="text-blue-400 underline hover:text-blue-300">View Document</a>
                ) : (
                    <p className="text-zinc-500">No resume uploaded.</p>
                )}
            </div>

            <div className="mt-10 bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
                <h2 className="text-xl font-semibold mb-4">Interview History</h2>
                {history.length === 0 ? (
                    <p className="text-zinc-500">No interviews scheduled yet.</p>
                ) : (
                    <div className="space-y-4">
                        {history.map(m => (
                            <div key={m._id} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800">
                                <div className="flex justify-between items-center mb-2">
                                    <h3 className="font-semibold text-white">{m.title}</h3>
                                    <span className={`text-xs px-2 py-1 rounded-md border ${m.status === 'completed' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>
                                        {m.status}
                                    </span>
                                </div>
                                <p className="text-sm text-zinc-400 mb-2">{new Date(m.scheduledAt).toLocaleString()}</p>
                                
                                {m.feedback && m.feedback.rating && (
                                    <div className="mt-4 pt-4 border-t border-zinc-800 text-sm space-y-1">
                                        <p><strong className="text-zinc-300">Rating:</strong> {m.feedback.rating}/5</p>
                                        <p><strong className="text-zinc-300">Tech Skills:</strong> {m.feedback.technicalSkills || 'N/A'}</p>
                                        <p><strong className="text-zinc-300">Communication:</strong> {m.feedback.communication || 'N/A'}</p>
                                        <p className="whitespace-pre-line break-words"><strong className="text-zinc-300">Notes:</strong> {m.feedback.comments || 'None'}</p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CandidateProfile;
