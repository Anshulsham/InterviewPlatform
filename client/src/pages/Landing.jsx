import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FaBolt, FaVideo, FaUsers, FaCalendarCheck } from 'react-icons/fa';

const Landing = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-blue-500/30 flex flex-col">
            {/* NAVBAR */}
            <nav className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center border border-blue-500/30">
                            <FaBolt className="text-blue-500 text-sm" />
                        </div>
                        <span className="text-lg font-medium tracking-tight">StreamConnect Recruit</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={() => navigate('/login')}
                            className="text-zinc-400 hover:text-white font-medium text-sm transition-colors"
                        >
                            Log in
                        </button>
                        <button 
                            onClick={() => navigate('/signup')}
                            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-lg shadow-blue-900/20"
                        >
                            Get Started
                        </button>
                    </div>
                </div>
            </nav>

            {/* HERO SECTION */}
            <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-widest mb-8">
                    <span>For Companies & Recruiters</span>
                </div>
                <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 max-w-4xl">
                    The Ultimate <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">Interview CRM</span>
                </h1>
                <p className="text-xl text-zinc-400 max-w-2xl mb-10 leading-relaxed">
                    Manage candidates, schedule technical interviews, and conduct seamless WebRTC video calls—all from one powerful dashboard.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-2xl">
                    <button 
                        onClick={() => navigate('/signup')}
                        className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-xl text-lg font-medium transition-all shadow-lg shadow-blue-900/20"
                    >
                        Start Recruiting
                    </button>
                    <button 
                        onClick={() => {
                            // Dummy demo action or just toast for now
                            alert("Demo mode coming soon! Please sign up or log in to use the platform.");
                        }}
                        className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-4 rounded-xl text-lg font-medium transition-all shadow-lg shadow-emerald-900/20"
                    >
                        Try Demo
                    </button>
                    <button 
                        onClick={() => navigate('/login')}
                        className="w-full sm:w-auto bg-zinc-800 hover:bg-zinc-700 text-white px-8 py-4 rounded-xl text-lg font-medium transition-all"
                    >
                        Go to Dashboard
                    </button>
                </div>

                {/* FEATURES */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-24 max-w-5xl w-full text-left">
                    <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                        <div className="w-12 h-12 bg-blue-600/20 rounded-xl flex items-center justify-center mb-4 border border-blue-500/20">
                            <FaUsers className="text-blue-500 text-xl" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2">Candidate CRM</h3>
                        <p className="text-zinc-400 text-sm">Store candidate details, resumes, and statuses locally. Never lose track of your pipeline.</p>
                    </div>
                    <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                        <div className="w-12 h-12 bg-emerald-600/20 rounded-xl flex items-center justify-center mb-4 border border-emerald-500/20">
                            <FaCalendarCheck className="text-emerald-500 text-xl" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2">One-Click Scheduling</h3>
                        <p className="text-zinc-400 text-sm">Pick a candidate, set a time, and we'll automatically generate and email the secure meeting link.</p>
                    </div>
                    <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
                        <div className="w-12 h-12 bg-purple-600/20 rounded-xl flex items-center justify-center mb-4 border border-purple-500/20">
                            <FaVideo className="text-purple-500 text-xl" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2">Frictionless Video</h3>
                        <p className="text-zinc-400 text-sm">Candidates join directly via link—no app installs, no logins. You get host controls and private notes.</p>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Landing;
