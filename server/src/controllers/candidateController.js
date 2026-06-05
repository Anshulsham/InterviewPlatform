const Candidate = require('../models/candidate');

exports.createCandidate = async (req, res) => {
    try {
        const { firstName, lastName, email, phone, skills, resumeUrl, status } = req.body;
        const candidate = new Candidate({
            firstName,
            lastName,
            email,
            phone,
            skills,
            resumeUrl,
            status: status || 'Sourced',
            recruiterId: req.user._id
        });
        await candidate.save();
        res.status(201).json({ success: true, candidate });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to create candidate', error: error.message });
    }
};

exports.getCandidates = async (req, res) => {
    try {
        // Recruiters only see candidates they added
        const candidates = await Candidate.find({ recruiterId: req.user._id }).sort({ createdAt: -1 });
        res.status(200).json({ success: true, candidates });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch candidates' });
    }
};

exports.getCandidateById = async (req, res) => {
    try {
        const candidate = await Candidate.findOne({ _id: req.params.id, recruiterId: req.user._id });
        if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });

        const Meeting = require('../models/meeting');
        const history = await Meeting.find({ candidateId: candidate._id }).sort({ scheduledAt: -1 });

        res.status(200).json({ success: true, candidate, history });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch candidate' });
    }
};

exports.updateCandidate = async (req, res) => {
    try {
        const candidate = await Candidate.findOneAndUpdate(
            { _id: req.params.id, recruiterId: req.user._id },
            req.body,
            { new: true }
        );
        if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
        res.status(200).json({ success: true, candidate });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update candidate' });
    }
};

exports.deleteCandidate = async (req, res) => {
    try {
        const candidate = await Candidate.findOneAndDelete({ _id: req.params.id, recruiterId: req.user._id });
        if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
        res.status(200).json({ success: true, message: 'Candidate deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete candidate' });
    }
};
