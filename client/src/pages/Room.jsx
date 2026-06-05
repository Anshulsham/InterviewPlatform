import React, { useEffect, useContext, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { SocketContext } from '../context/SocketContext';
import axiosClient, { API_ORIGIN } from '../utils/axiosClient';
import toast from 'react-hot-toast';
import Editor from '@monaco-editor/react';
import {
    FaMicrophone, FaMicrophoneSlash,
    FaVideo, FaVideoSlash,
    FaDesktop, FaCode, FaSignOutAlt, FaCircle, FaRegKeyboard,
    FaLock, FaTimes, FaPaperPlane, FaChevronDown, FaGoogle
} from 'react-icons/fa';

// --- HELPER HOOK: USE DEBOUNCE ---
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => setDebouncedValue(value), delay);
        return () => clearTimeout(handler);
    }, [value, delay]);
    return debouncedValue;
}

const candidateAuthMessages = {
    email_mismatch: "Please sign in with the Google account that received this interview invitation.",
    expired: "The Google sign-in request expired. Please try again.",
    google_denied: "Google sign-in was cancelled. Please continue with Google to join.",
    callback_failed: "Google sign-in could not be completed. Please try again.",
    missing_oauth_data: "Google sign-in returned incomplete data. Please try again.",
    missing_id_token: "Google did not return a verified identity token. Please try again.",
    meeting_not_found: "This interview link is no longer available."
};

const Room = () => {
    const { roomId } = useParams();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    // --- UI STATES ---
    const [isMicOn, setIsMicOn] = useState(() => localStorage.getItem('mic-preference') !== 'off');
    const [isVideoOn, setIsVideoOn] = useState(() => localStorage.getItem('video-preference') !== 'off');
    const [isNoteMode, setIsNoteMode] = useState(false);

    // --- DATA STATES ---
    const [text, setText] = useState("// Loading shared code...");
    const [roomAccess, setRoomAccess] = useState({
        status: 'checking',
        role: null,
        meeting: null,
        candidate: null,
        message: ''
    });
    const [isStartingGoogle, setIsStartingGoogle] = useState(false);

    // Private Feedback (DB)
    const [feedback, setFeedback] = useState({ rating: 5, technicalSkills: '', communication: '', comments: '' });
    const [editorLanguage, setEditorLanguage] = useState('javascript');
    const [showPrivateNotes, setShowPrivateNotes] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

    // --- SOCKET CONTEXT ---
    const {
        joinRoom, startCamera, localStream, remoteStream,
        toggleMic, toggleVideo, shareScreen,
        incomingRequest, acceptEntry, rejectEntry, isWaiting,
        sendText, remoteText, toggleRemoteNoteMode, remoteNoteMode, // <--- Destructured here
        isScreenSharing, isHost, endMeeting
    } = useContext(SocketContext);

    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);

    const debouncedCode = useDebounce(text, 1000);
    const joinedRoomRef = useRef(false);

    // --- ROOM ACCESS GATE ---
    useEffect(() => {
        let isActive = true;
        joinedRoomRef.current = false;
        setIsLoaded(false);
        setRoomAccess((currentAccess) => ({
            ...currentAccess,
            status: 'checking',
            message: ''
        }));

        const verifyRoomAccess = async () => {
            const authError = new URLSearchParams(window.location.search).get('candidateAuth');

            try {
                const { data } = await axiosClient.get(`/candidate-auth/session/${roomId}`);
                if (!isActive) return;

                setRoomAccess({
                    status: 'allowed',
                    role: data.role,
                    meeting: data.meeting,
                    candidate: data.candidate,
                    message: ''
                });
            } catch (error) {
                if (!isActive) return;

                const response = error.response;
                if (response?.status === 401 && response.data?.requiresGoogleAuth) {
                    setRoomAccess({
                        status: 'requires-google',
                        role: null,
                        meeting: response.data.meeting || null,
                        candidate: null,
                        message: candidateAuthMessages[authError] || response.data.message || ''
                    });
                    return;
                }

                setRoomAccess({
                    status: 'denied',
                    role: null,
                    meeting: response?.data?.meeting || null,
                    candidate: null,
                    message: candidateAuthMessages[authError] || response?.data?.message || "Could not verify interview access."
                });
            }
        };

        verifyRoomAccess();

        return () => {
            isActive = false;
        };
    }, [roomId]);

    // --- INITIALIZATION ---
    useEffect(() => {
        if (roomAccess.status !== 'allowed' || joinedRoomRef.current) return;

        joinedRoomRef.current = true;
        startCamera().then(() => joinRoom(roomId, roomAccess.role === 'host' ? user?._id : null));

        const fetchMeetingHistory = async () => {
            try {
                const { data } = await axiosClient.get(`/meetings/${roomId}`);

                if (data.meeting && data.meeting.codeContent) {
                    setText(data.meeting.codeContent);
                } else {
                    setText("");
                }

                if (data.meeting && data.meeting.feedback && data.meeting.feedback.rating) {
                    setFeedback(data.meeting.feedback);
                }

                setIsLoaded(true);
            } catch (error) {
                console.error("Failed to load history", error);
                toast.error("Could not load shared code");
                setIsLoaded(true);
            }
        };
        fetchMeetingHistory();
    }, [joinRoom, roomAccess.role, roomAccess.status, roomId, startCamera, user?._id]);

    // --- [RESTORED] SOCKET SYNCHRONIZATION LOGIC ---

    // 1. Sync Shared Code (Listen for partner's typing)
    useEffect(() => {
        if (remoteText !== undefined) {
            setText(remoteText);
        }
    }, [remoteText]);

    // 2. Sync Note Mode (Listen for partner's toggle)
    useEffect(() => {
        if (remoteNoteMode !== null) {
            setIsNoteMode(remoteNoteMode);
        }
    }, [remoteNoteMode]);

    // --- AUTO-SAVE LOGIC (DB) ---
    useEffect(() => {
        if (!isLoaded) return;

        const saveCode = async () => {
            try {
                await axiosClient.put(`/meetings/${roomId}/save`, { codeContent: debouncedCode });
            } catch (error) {
                console.error("Code Save failed", error);
            }
        };
        saveCode();
    }, [debouncedCode, roomId, isLoaded]);

    // --- VIDEO ATTACHMENT LOGIC (Prevents Blank Screen on Toggle) ---
    useEffect(() => {
        if (localVideoRef.current && localStream) {
            localVideoRef.current.srcObject = localStream;
        }
    }, [localStream, isNoteMode, isScreenSharing, isWaiting]);

    useEffect(() => {
        if (remoteVideoRef.current && remoteStream) {
            remoteVideoRef.current.srcObject = remoteStream;
        }
    }, [remoteStream, isNoteMode, isScreenSharing, isWaiting]);

    // --- HANDLERS ---
    const handleSubmitFeedback = async () => {
        setIsSubmittingFeedback(true);
        try {
            await axiosClient.post(`/meetings/${roomId}/feedback`, feedback);
            toast.success("Feedback submitted & Interview marked completed!");
            setShowPrivateNotes(false);
        } catch (error) {
            console.error("Feedback failed", error);
            toast.error("Failed to submit feedback.");
        } finally {
            setIsSubmittingFeedback(false);
        }
    };

    const handleMicToggle = () => {
        const newState = toggleMic();
        setIsMicOn(newState);
        localStorage.setItem('mic-preference', newState ? 'on' : 'off');
    };

    const handleVideoToggle = () => {
        const newState = toggleVideo();
        setIsVideoOn(newState);
        localStorage.setItem('video-preference', newState ? 'on' : 'off');
    };

    const handleLeave = () => window.location.href = '/';

    const handleGoogleSignIn = () => {
        setIsStartingGoogle(true);
        window.location.href = `${API_ORIGIN}/api/candidate-auth/google/start?roomId=${encodeURIComponent(roomId)}`;
    };

    const handleScreenShare = async () => {
        if (!isScreenSharing) await shareScreen();
        else alert("Click 'Stop Sharing' on the browser popup to end.");
    };

    const handleTextChange = (value) => {
        const newText = value || '';
        setText(newText);
        sendText(newText); // Send to partner via Socket
    };

    const handleNoteToggle = () => {
        const newState = !isNoteMode;
        setIsNoteMode(newState);
        toggleRemoteNoteMode(newState); // Send signal to partner
    };

    const isSidebarLayout = isNoteMode;

    // --- RENDER ---
    if (roomAccess.status === 'checking') {
        return (
            <div className="h-screen w-screen bg-zinc-950 flex flex-col items-center justify-center text-white">
                <div className="w-14 h-14 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-5"></div>
                <h2 className="text-xl font-medium">Checking interview access...</h2>
            </div>
        );
    }

    if (roomAccess.status === 'requires-google') {
        return (
            <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6 relative overflow-hidden font-sans">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-125 h-125 bg-blue-500/10 rounded-full blur-[100px] -z-10 opacity-40 pointer-events-none"></div>
                <div className="w-full max-w-md bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 backdrop-blur-xl shadow-2xl">
                    <div className="text-center mb-7">
                        <div className="inline-flex items-center justify-center w-12 h-12 bg-zinc-800/50 rounded-xl mb-4 border border-zinc-700">
                            <FaLock className="text-blue-500 text-lg" />
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight">Interview verification</h2>
                        <p className="text-zinc-400 text-sm mt-2">
                            Continue with the Google account that received this invitation.
                        </p>
                    </div>

                    {roomAccess.meeting && (
                        <div className="mb-5 rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
                            <p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">Interview</p>
                            <h3 className="text-white font-medium">{roomAccess.meeting.title}</h3>
                            <p className="text-zinc-400 text-sm mt-1">
                                {new Date(roomAccess.meeting.scheduledAt).toLocaleString()}
                            </p>
                        </div>
                    )}

                    {roomAccess.message && (
                        <div className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                            {roomAccess.message}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={isStartingGoogle}
                        className="w-full bg-white hover:bg-zinc-100 text-zinc-950 font-medium py-3.5 rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isStartingGoogle ? (
                            <span className="w-5 h-5 border-2 border-zinc-400 border-t-zinc-950 rounded-full animate-spin"></span>
                        ) : (
                            <>
                                <FaGoogle />
                                <span>Continue with Google</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        );
    }

    if (roomAccess.status === 'denied') {
        return (
            <div className="h-screen w-screen bg-zinc-950 flex flex-col items-center justify-center text-white p-6 text-center">
                <div className="w-full max-w-md">
                    <div className="inline-flex items-center justify-center w-12 h-12 bg-red-500/10 rounded-xl mb-4 border border-red-500/20">
                        <FaLock className="text-red-400 text-lg" />
                    </div>
                    <h2 className="text-2xl font-semibold">Unable to join interview</h2>
                    <p className="text-zinc-400 mt-2">{roomAccess.message}</p>
                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="mt-6 px-5 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-medium"
                    >
                        Go home
                    </button>
                </div>
            </div>
        );
    }

    if (isWaiting) {
        return (
            <div className="h-screen w-screen bg-zinc-900 flex flex-col items-center justify-center text-white">
                <div className="w-16 h-16 border-4 border-green-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                <h2 className="text-2xl font-light mb-2">Waiting for host...</h2>
            </div>
        );
    }

    return (
        <div className="h-screen w-screen bg-zinc-900 text-gray-300 flex flex-col font-sans overflow-hidden relative">
            {/* HEADER */}
            <header className="flex items-center justify-between px-6 py-3 bg-zinc-800 border-b border-zinc-700 h-16 shrink-0 z-50 relative">
                <div className="flex items-center gap-4">
                    <h1 className="text-white text-lg font-medium tracking-tight">Interview Room</h1>
                    {isHost && (
                        <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-500/10 border border-amber-500/20 rounded-md">
                            <span className="text-[10px] uppercase font-bold text-amber-500 tracking-wider">Host</span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900/50 rounded-full border border-zinc-700">
                        <FaCircle size={8} className="text-green-500" />
                        <span className="text-xs font-medium text-zinc-400">Live</span>
                    </div>
                    <div className="h-6 w-px bg-zinc-700 mx-1"></div>
                    <button onClick={handleNoteToggle} className={`p-2.5 rounded-lg transition-all ${isNoteMode ? 'bg-green-600 text-white' : 'text-zinc-400 hover:bg-zinc-700'}`}>
                        <FaRegKeyboard size={18} />
                    </button>
                    <button onClick={handleScreenShare} className={`p-2.5 rounded-lg transition-all ${isScreenSharing ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-700'}`}>
                        <FaDesktop size={18} />
                    </button>
                    {isHost && (
                        <button onClick={() => setShowPrivateNotes(!showPrivateNotes)} className={`p-2.5 rounded-lg transition-all ${showPrivateNotes ? 'bg-amber-600 text-white' : 'text-zinc-400 hover:bg-zinc-700'}`}>
                            <FaLock size={16} />
                        </button>
                    )}
                    {isHost ? (
                        <button onClick={endMeeting} className="ml-2 flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium">
                            <FaSignOutAlt />
                            <span>End Meeting</span>
                        </button>
                    ) : (
                        <button onClick={handleLeave} className="ml-2 flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 rounded-lg text-sm font-medium border border-red-500/20">
                            <FaSignOutAlt />
                            <span>Leave</span>
                        </button>
                    )}
                </div>
            </header>

            {/* MAIN CONTENT */}
            <div className="flex-1 flex overflow-hidden relative z-0">
                {isSidebarLayout ? (
                    <>
                        <main className="flex-1 bg-zinc-900 flex flex-col min-w-0">
                            <div className="flex-1 p-6">
                                <div className="h-full bg-zinc-800/50 rounded-2xl border border-zinc-700/50 flex flex-col overflow-hidden backdrop-blur-sm">
                                    <div className="px-4 py-2.5 border-b border-zinc-700/50 bg-zinc-800/80 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <FaCode className="text-zinc-500 text-xs" />
                                            <span className="text-sm font-medium text-zinc-300">Code Editor</span>
                                        </div>
                                        <div className="relative">
                                            <select
                                                value={editorLanguage}
                                                onChange={(e) => setEditorLanguage(e.target.value)}
                                                className="appearance-none bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs font-medium rounded-lg pl-3 pr-7 py-1.5 outline-none focus:border-blue-500/50 cursor-pointer"
                                            >
                                                <option value="javascript">JavaScript</option>
                                                <option value="typescript">TypeScript</option>
                                                <option value="python">Python</option>
                                                <option value="java">Java</option>
                                                <option value="cpp">C++</option>
                                                <option value="c">C</option>
                                                <option value="csharp">C#</option>
                                                <option value="go">Go</option>
                                                <option value="rust">Rust</option>
                                                <option value="sql">SQL</option>
                                                <option value="html">HTML</option>
                                                <option value="css">CSS</option>
                                            </select>
                                            <FaChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 text-[8px] pointer-events-none" />
                                        </div>
                                    </div>
                                    <div className="flex-1 min-h-0">
                                        <Editor
                                            height="100%"
                                            language={editorLanguage}
                                            theme="vs-dark"
                                            value={text}
                                            onChange={handleTextChange}
                                            options={{
                                                fontSize: 14,
                                                fontFamily: "'Fira Code', 'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
                                                minimap: { enabled: false },
                                                scrollBeyondLastLine: false,
                                                padding: { top: 16 },
                                                lineNumbers: 'on',
                                                renderLineHighlight: 'line',
                                                bracketPairColorization: { enabled: true },
                                                autoIndent: 'full',
                                                tabSize: 2,
                                                wordWrap: 'on',
                                                smoothScrolling: true,
                                                cursorBlinking: 'smooth',
                                                cursorSmoothCaretAnimation: 'on',
                                            }}
                                            loading={
                                                <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
                                                    Loading editor...
                                                </div>
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        </main>
                        <aside className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col p-4 gap-4 overflow-y-auto z-10">
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-semibold text-zinc-500 uppercase">Interviewer</span>
                                <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800">
                                    {remoteStream ? <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex items-center justify-center text-zinc-500 text-xs">Connecting...</div>}
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-semibold text-zinc-500 uppercase">You</span>
                                <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 group">
                                    <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${!isScreenSharing ? 'scale-x-[-1]' : ''} ${isVideoOn ? 'opacity-100' : 'opacity-0'}`} />
                                    <div className="absolute bottom-2 right-2 flex gap-1.5 z-50">
                                        <button onClick={handleMicToggle} className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white">{isMicOn ? <FaMicrophone size={10} /> : <FaMicrophoneSlash size={10} />}</button>
                                        <button onClick={handleVideoToggle} className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white">{isVideoOn ? <FaVideo size={10} /> : <FaVideoSlash size={10} />}</button>
                                    </div>
                                </div>
                            </div>
                        </aside>
                    </>
                ) : (
                    <div className="flex-1 p-6 grid grid-cols-2 gap-6 items-center justify-center max-w-400 mx-auto w-full">
                        <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl">
                            {remoteStream ? <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-contain bg-black" /> : <div className="absolute inset-0 flex items-center justify-center text-zinc-500">Waiting...</div>}
                        </div>
                        <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl group">
                            <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-contain bg-black ${!isScreenSharing ? 'scale-x-[-1] object-cover' : ''} ${isVideoOn ? 'opacity-100' : 'opacity-0'}`} />
                            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/50 backdrop-blur-xl p-3 rounded-2xl border border-white/10 opacity-0 group-hover:opacity-100 transition-all duration-300 z-50">
                                <button onClick={handleMicToggle} className={`p-3 rounded-xl transition-all ${!isMicOn ? 'bg-red-500 text-white' : 'bg-zinc-800/80 text-white hover:bg-zinc-700'}`}>
                                    {isMicOn ? <FaMicrophone /> : <FaMicrophoneSlash />}
                                </button>
                                <button onClick={handleVideoToggle} className={`p-3 rounded-xl transition-all ${!isVideoOn ? 'bg-red-500 text-white' : 'bg-zinc-800/80 text-white hover:bg-zinc-700'}`}>
                                    {isVideoOn ? <FaVideo /> : <FaVideoSlash />}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* PRIVATE FEEDBACK DRAWER */}
            {isHost && (
                <div className={`absolute top-16 bottom-0 right-0 w-96 bg-zinc-900/95 backdrop-blur-xl border-l border-zinc-700 shadow-2xl transform transition-transform duration-300 ease-in-out z-200 flex flex-col ${showPrivateNotes ? 'translate-x-0' : 'translate-x-full'}`}>
                    <div className="flex items-center justify-between p-4 border-b border-zinc-700/50 bg-zinc-800/50">
                        <div className="flex items-center gap-2"><FaLock className="text-amber-500 text-xs" /><span className="font-medium text-white text-sm">Submit Feedback</span></div>
                        <button onClick={() => setShowPrivateNotes(false)} className="p-1.5 text-zinc-400 hover:text-white"><FaTimes /></button>
                    </div>
                    <div className="flex-1 p-6 space-y-4 overflow-y-auto">
                        <div className="space-y-1">
                            <label className="text-xs text-zinc-400 uppercase font-semibold">Rating (1-5)</label>
                            <input type="number" min="1" max="5" value={feedback.rating} onChange={(e) => setFeedback({ ...feedback, rating: e.target.value })} className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-white" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-zinc-400 uppercase font-semibold">Technical Skills</label>
                            <input type="text" placeholder="e.g. React, Node.js" value={feedback.technicalSkills} onChange={(e) => setFeedback({ ...feedback, technicalSkills: e.target.value })} className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-white" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-zinc-400 uppercase font-semibold">Communication</label>
                            <input type="text" placeholder="e.g. Clear, articulate" value={feedback.communication} onChange={(e) => setFeedback({ ...feedback, communication: e.target.value })} className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-white" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-zinc-400 uppercase font-semibold">Additional Notes</label>
                            <textarea
                                value={feedback.comments}
                                onChange={(e) => setFeedback({ ...feedback, comments: e.target.value })}
                                placeholder="General feedback..."
                                className="w-full h-32 bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-white resize-none"
                            />
                        </div>
                    </div>
                    <div className="p-4 border-t border-zinc-700/50 bg-zinc-800/30">
                        <button
                            onClick={handleSubmitFeedback}
                            disabled={isSubmittingFeedback}
                            className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg shadow-lg"
                        >
                            {isSubmittingFeedback ? <span className="animate-pulse">Submitting...</span> : <><FaPaperPlane size={12} /><span>Submit & Complete</span></>}
                        </button>
                    </div>
                </div>
            )}

            {/* ACCESS MODAL */}
            {incomingRequest && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-300 bg-zinc-900 border border-zinc-700 p-6 rounded-xl shadow-2xl flex flex-col items-center gap-4 w-80">
                    {incomingRequest.guestPicture && (
                        <img src={incomingRequest.guestPicture} alt="" className="w-14 h-14 rounded-full border border-zinc-700" />
                    )}
                    <div className="text-center">
                        <h3 className="text-white font-medium">Access Request</h3>
                        <p className="text-zinc-300 text-sm mt-1">{incomingRequest.guestName || 'Candidate'}</p>
                        <p className="text-zinc-500 text-xs">{incomingRequest.guestEmail || 'Verified with Google'}</p>
                    </div>
                    <div className="flex gap-3 w-full">
                        <button onClick={rejectEntry} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-sm">Deny</button>
                        <button onClick={acceptEntry} className="flex-1 py-2.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-sm">Admit</button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Room;
