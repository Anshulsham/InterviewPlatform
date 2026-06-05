const nodemailer = require('nodemailer');

// Configure the email transporter
// Ensure MAIL_USER and MAIL_PASS are in your .env file
const transporter = nodemailer.createTransport({
    service: 'gmail', 
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS 
    }
});

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));

const sendSignupOtpEmail = async (to, otp, firstName = 'there', expiresInMinutes = 10) => {
    try {
        const safeName = escapeHtml(firstName);
        const safeOtp = escapeHtml(otp);
        const safeExpiresInMinutes = escapeHtml(expiresInMinutes);

        const mailOptions = {
            from: `"StreamConnect" <${process.env.MAIL_USER}>`,
            to,
            subject: "Your StreamConnect verification code",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;">
                    <h2 style="color: #2563EB; margin-top: 0;">Verify your email</h2>
                    <p>Hello ${safeName},</p>
                    <p>Use this code to finish creating your StreamConnect account:</p>

                    <div style="text-align: center; margin: 28px 0;">
                        <div style="display: inline-block; letter-spacing: 8px; font-size: 32px; font-weight: 700; color: #111827; background: #f3f4f6; padding: 16px 22px; border-radius: 10px; border: 1px solid #e5e7eb;">
                            ${safeOtp}
                        </div>
                    </div>

                    <p>This code expires in ${safeExpiresInMinutes} minutes. If you did not request this, you can safely ignore this email.</p>
                    <p style="margin-top: 28px; font-size: 12px; color: #6b7280;">This email was generated automatically by StreamConnect.</p>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`Signup OTP email sent to ${to}: ${info.messageId}`);
        return true;
    } catch (error) {
        console.error("Signup OTP Email Error:", error);
        return false;
    }
};

/**
 * 1. Sends a meeting invitation email to the guest.
 */
const sendInvitationEmail = async (to, link, title, hostName, time) => {
    try {
        const mailOptions = {
            from: `"StreamConnect" <${process.env.MAIL_USER}>`,
            to: to,
            subject: `Invitation: ${title} with ${hostName}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
                    <h2 style="color: #2563EB;">Video Interview Invitation</h2>
                    <p>Hello,</p>
                    <p>You have been invited to a video interview via StreamConnect.</p>
                    
                    <div style="background-color: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
                        <p><strong>Host:</strong> ${hostName}</p>
                        <p><strong>Topic:</strong> ${title}</p>
                        <p><strong>Time:</strong> ${time}</p>
                    </div>

                    <p>When it's time, please click the button below to join the secure room:</p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${link}" style="background-color: #2563EB; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                            Join Meeting
                        </a>
                    </div>
                    
                    <p style="color: #64748b; font-size: 12px;">
                        Or copy this link: <br>
                        <a href="${link}">${link}</a>
                    </p>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`ðŸ“§ Invitation sent to ${to}: ${info.messageId}`);
        return true;
    } catch (error) {
        console.error("âŒ Invitation Email Error:", error);
        return false;
    }
};

/**
 * 2. Sends the Private Interview Notes to the Host.
 * (Triggered manually by the Host at the end of the interview)
 */
const sendNotesEmail = async (hostEmail, hostName, candidateEmail, meetingTitle, scheduledAt, notesContent) => {
    try {
        // A. Format the Date nicely (e.g., "Monday, January 15, 2026 at 10:00 AM")
        const formattedDate = new Date(scheduledAt).toLocaleString('en-US', {
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit'
        });

        // B. Handle empty notes gracefully
        const finalNotes = notesContent ? notesContent : "<i>No notes recorded for this session.</i>";

        // C. Format Newlines: Convert text "\n" to HTML "<br>" so paragraphs look right
        const formattedNotes = finalNotes.replace(/\n/g, '<br>');

        const mailOptions = {
            from: `"StreamConnect" <${process.env.MAIL_USER}>`,
            to: hostEmail, // Send TO the Host
            subject: `Interview Notes: ${meetingTitle} - ${candidateEmail}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6; border: 1px solid #e0e0e0; border-radius: 10px; padding: 20px;">
                    
                    <h2 style="color: #2563EB; border-bottom: 2px solid #eee; padding-bottom: 10px; margin-top: 0;">Interview Summary</h2>
                    
                    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                        <tr style="background-color: #f8fafc;">
                            <td style="padding: 10px; border: 1px solid #eee; width: 30%;"><strong>Candidate:</strong></td>
                            <td style="padding: 10px; border: 1px solid #eee;">${candidateEmail}</td>
                        </tr>
                        <tr>
                            <td style="padding: 10px; border: 1px solid #eee;"><strong>Topic:</strong></td>
                            <td style="padding: 10px; border: 1px solid #eee;">${meetingTitle}</td>
                        </tr>
                        <tr style="background-color: #f8fafc;">
                            <td style="padding: 10px; border: 1px solid #eee;"><strong>Date:</strong></td>
                            <td style="padding: 10px; border: 1px solid #eee;">${formattedDate}</td>
                        </tr>
                    </table>

                    <div style="background-color: #fffaf0; border-left: 4px solid #f59e0b; padding: 15px; margin-top: 20px; border-radius: 4px;">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
                            <span style="font-size: 18px;">ðŸ”’</span>
                            <h3 style="margin: 0; color: #d97706; font-size: 16px;">Your Private Notes</h3>
                        </div>
                        <div style="font-family: 'Courier New', Courier, monospace; white-space: pre-wrap; font-size: 14px; color: #444;">${formattedNotes}</div>
                    </div>

                    <p style="margin-top: 30px; font-size: 12px; color: #94a3b8; text-align: center;">
                        This email was generated automatically by StreamConnect.<br>
                        These notes were stored locally on your device and are now archived here.
                    </p>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`âœ… Notes email sent to ${hostEmail}: ${info.messageId}`);
        return true;

    } catch (error) {
        console.error("âŒ Notes Email Error:", error);
        return false;
    }
};

/**
 * 3. Sends Official Candidate Assessment Proof to Company Stakeholders.
 */
const sendProofEmail = async (targetEmail, meetingData) => {
    try {
        const { title, scheduledAt, candidateId, recruiterId, feedback } = meetingData;
        const candidateName = candidateId ? `${candidateId.firstName} ${candidateId.lastName || ''}` : 'N/A';
        const candidateEmail = candidateId?.email || 'N/A';
        const candidatePhone = candidateId?.phone || 'N/A';
        const candidateStatus = candidateId?.status || 'N/A';
        const resumeUrl = candidateId?.resumeUrl || '';

        const hostName = recruiterId ? `${recruiterId.firstName} ${recruiterId.lastName || ''}` : 'Recruiter';
        const hostEmail = recruiterId?.emailId || recruiterId?.email || 'N/A';

        const formattedDate = new Date(scheduledAt).toLocaleString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const rating = feedback?.rating || 'N/A';
        const techSkills = feedback?.technicalSkills || 'None specified';
        const comments = feedback?.comments ? feedback.comments.replace(/\n/g, '<br>') : '<i>No notes recorded.</i>';

        const mailOptions = {
            from: `"StreamConnect Audit" <${process.env.MAIL_USER}>`,
            to: targetEmail,
            subject: `Official Interview Assessment Proof: ${candidateName} - ${title}`,
            html: `
                <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 650px; margin: 0 auto; color: #1e293b; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
                    <!-- Header -->
                    <div style="background-color: #0f172a; padding: 24px; text-align: center; border-bottom: 3px solid #3b82f6;">
                        <h1 style="color: #ffffff; font-size: 20px; margin: 0; font-weight: 600; letter-spacing: 0.5px;">OFFICIAL CANDIDATE ASSESSMENT DOSSIER</h1>
                        <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">Verified Evaluation Record & Proof</p>
                    </div>

                    <!-- Content -->
                    <div style="padding: 32px;">
                        <!-- Section 1: Candidate -->
                        <div style="margin-bottom: 28px;">
                            <h2 style="font-size: 14px; text-transform: uppercase; color: #3b82f6; border-bottom: 2px solid #eff6ff; padding-bottom: 6px; margin: 0 0 16px 0; letter-spacing: 1px;">1. Candidate Profile</h2>
                            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                                <tr style="background-color: #f8fafc;">
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; width: 35%; font-weight: 600; color: #475569;">Full Name</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #0f172a;">${candidateName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #475569;">Email Address</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; color: #334155;">${candidateEmail}</td>
                                </tr>
                                <tr style="background-color: #f8fafc;">
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #475569;">Phone Number</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; color: #334155;">${candidatePhone}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #475569;">Pipeline Status</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9;">
                                        <span style="background-color: #e2e8f0; color: #334155; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">${candidateStatus}</span>
                                    </td>
                                </tr>
                                ${resumeUrl ? `
                                <tr style="background-color: #f8fafc;">
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #475569;">Resume Document</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9;">
                                        <a href="${resumeUrl}" target="_blank" style="color: #2563eb; font-weight: 600; text-decoration: none;">View Official Resume â†—</a>
                                    </td>
                                </tr>
                                ` : ''}
                            </table>
                        </div>

                        <!-- Section 2: Interviewer -->
                        <div style="margin-bottom: 28px;">
                            <h2 style="font-size: 14px; text-transform: uppercase; color: #3b82f6; border-bottom: 2px solid #eff6ff; padding-bottom: 6px; margin: 0 0 16px 0; letter-spacing: 1px;">2. Interviewer Credentials</h2>
                            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                                <tr style="background-color: #f8fafc;">
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; width: 35%; font-weight: 600; color: #475569;">Evaluator Name</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; color: #0f172a; font-weight: 600;">${hostName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; font-weight: 600; color: #475569;">Official Host Email</td>
                                    <td style="padding: 10px 14px; border: 1px solid #f1f5f9; color: #334155;">${hostEmail}</td>
                                </tr>
                            </table>
                        </div>

                        <!-- Section 3: Assessment -->
                        <div>
                            <h2 style="font-size: 14px; text-transform: uppercase; color: #3b82f6; border-bottom: 2px solid #eff6ff; padding-bottom: 6px; margin: 0 0 16px 0; letter-spacing: 1px;">3. Logged Evaluation Feedback</h2>
                            
                            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px;">
                                <div style="margin-bottom: 12px;">
                                    <span style="font-size: 13px; color: #64748b; display: block; font-weight: 600;">ROUND TITLE & TIME</span>
                                    <span style="font-size: 16px; font-weight: 600; color: #0f172a; display: block;">${title}</span>
                                    <span style="font-size: 12px; color: #475569;">${formattedDate}</span>
                                </div>

                                <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 12px;">
                                    <span style="font-size: 13px; color: #64748b; display: block; font-weight: 600;">OVERALL RATING</span>
                                    <div style="font-size: 18px; font-weight: bold; color: #f59e0b; margin-top: 2px;">
                                        ${'â˜…'.repeat(Number(rating) || 0)}${'â˜†'.repeat(5 - (Number(rating) || 0))} 
                                        <span style="font-size: 14px; color: #334155; font-weight: 600; margin-left: 4px;">(${rating}/5)</span>
                                    </div>
                                </div>

                                <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 12px;">
                                    <span style="font-size: 13px; color: #64748b; display: block; font-weight: 600;">TECHNICAL SKILLS VERIFIED</span>
                                    <p style="margin: 4px 0 0 0; font-size: 14px; color: #1e293b; font-weight: 500;">${techSkills}</p>
                                </div>

                                <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 12px;">
                                    <span style="font-size: 13px; color: #64748b; display: block; font-weight: 600;">ASSESSMENT NOTES & COMMENTS</span>
                                    <div style="margin: 6px 0 0 0; font-size: 14px; color: #334155; line-height: 1.6; background-color: #ffffff; padding: 12px; border-radius: 6px; border: 1px solid #cbd5e1;">
                                        ${comments}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Footer -->
                    <div style="background-color: #f1f5f9; padding: 16px; text-align: center; border-top: 1px solid #e2e8f0;">
                        <p style="margin: 0; font-size: 11px; color: #64748b;">
                            Confidential Evaluation Record. Generated autonomously via StreamConnect Audit Systems.<br>
                            Unalterable evaluation record dispatched directly from authenticated recruitment server sessions.
                        </p>
                    </div>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`âœ… Audit proof email sent to ${targetEmail}: ${info.messageId}`);
        return true;
    } catch (error) {
        console.error("âŒ Send Proof Email Error:", error);
        return false;
    }
};

module.exports = { sendSignupOtpEmail, sendInvitationEmail, sendNotesEmail, sendProofEmail };
