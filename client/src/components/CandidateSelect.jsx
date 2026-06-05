import React, { useState, useRef, useEffect } from 'react';
import { FaSearch, FaChevronDown, FaTimes, FaUserPlus } from 'react-icons/fa';

const CandidateSelect = ({ candidates, value, onChange, onAddNew }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const containerRef = useRef(null);

    // Find currently selected candidate object
    const selectedCandidate = candidates.find(c => c._id === value);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, []);

    // Filter candidates based on search text
    const filteredCandidates = candidates.filter(c => {
        const fullName = `${c.firstName} ${c.lastName || ''}`.toLowerCase();
        const email = (c.email || '').toLowerCase();
        const query = search.toLowerCase();
        return fullName.includes(query) || email.includes(query);
    });

    const handleSelect = (id) => {
        onChange(id);
        setSearch('');
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onChange('');
        setSearch('');
        setIsOpen(true); // Open dropdown to pick someone else
    };

    return (
        <div className="relative w-full text-left" ref={containerRef}>
            {/* INPUT / TRIGGER */}
            <div 
                onClick={() => setIsOpen(prev => !prev)}
                className={`w-full bg-zinc-950 border ${isOpen ? 'border-blue-500/50 ring-1 ring-blue-500/20' : 'border-zinc-800'} rounded-xl px-4 py-2.5 text-sm flex items-center justify-between cursor-pointer transition-all hover:border-zinc-700`}
            >
                <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-2">
                    <FaSearch className="text-zinc-600 shrink-0 text-xs" />
                    {isOpen ? (
                        <input
                            type="text"
                            placeholder="Type to search candidates..."
                            className="bg-transparent text-white w-full outline-none text-sm placeholder-zinc-600 font-sans"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                        />
                    ) : selectedCandidate ? (
                        <span className="text-white font-medium truncate">
                            {selectedCandidate.firstName} {selectedCandidate.lastName} <span className="text-zinc-500 text-xs font-normal">({selectedCandidate.email})</span>
                        </span>
                    ) : (
                        <span className="text-zinc-600 select-none">Search and select a candidate...</span>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {value && !isOpen && (
                        <button 
                            type="button" 
                            onClick={handleClear}
                            className="p-1 text-zinc-500 hover:text-white transition-colors"
                            title="Clear selection"
                        >
                            <FaTimes className="text-xs" />
                        </button>
                    )}
                    <FaChevronDown className={`text-zinc-600 text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                </div>
            </div>

            {/* OVERLAY / DROPDOWN LIST */}
            {isOpen && (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden z-50 animate-in fade-in-80 slide-in-from-top-1 duration-150">
                    <div className="max-h-60 overflow-y-auto divide-y divide-zinc-900 custom-scrollbar">
                        {filteredCandidates.length > 0 ? (
                            filteredCandidates.map(c => (
                                <div
                                    key={c._id}
                                    onClick={() => handleSelect(c._id)}
                                    className={`px-4 py-3 flex flex-col cursor-pointer transition-colors ${c._id === value ? 'bg-blue-600/10 border-l-2 border-blue-500' : 'hover:bg-zinc-900/80'}`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className={`text-sm font-medium ${c._id === value ? 'text-blue-400' : 'text-white'}`}>
                                            {c.firstName} {c.lastName}
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded-md">
                                            {c.status}
                                        </span>
                                    </div>
                                    <span className="text-xs text-zinc-500 truncate mt-0.5">{c.email}</span>
                                </div>
                            ))
                        ) : (
                            <div className="px-4 py-8 text-center text-zinc-500 text-sm">
                                <p>No candidates found matching "{search}"</p>
                            </div>
                        )}
                    </div>

                    {/* SHORTCUT FOOTER */}
                    {onAddNew && (
                        <div className="p-2 border-t border-zinc-800/80 bg-zinc-900/30">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsOpen(false);
                                    onAddNew();
                                }}
                                className="w-full flex items-center justify-center gap-2 py-2 bg-zinc-900 hover:bg-zinc-800 text-blue-400 hover:text-blue-300 text-xs font-medium rounded-lg transition-colors border border-zinc-800"
                            >
                                <FaUserPlus className="text-xs" />
                                <span>+ Add New Candidate</span>
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default CandidateSelect;
