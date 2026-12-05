import { Response } from 'express';
import PDFDocument from 'pdfkit';
import { db } from '../db/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { v4 as uuidv4 } from 'uuid';

export const certificateController = {
  // Donor: Get all certificates for logged-in donor
  async getMyCertificates(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const donorUserId = req.user.id;
      const donorProfile = req.donorProfile || db.getDonorProfileByUserId(donorUserId);
      const donorProfileId = donorProfile?.id;

      const certs = db.getCertificates().filter(
        c => c.donor_user_id === donorUserId || (donorProfileId && c.donor_id === donorProfileId)
      );

      // Include summary statistics
      const totalFoodRescued = certs.reduce((sum, c) => sum + (c.food_quantity_kg || 0), 0);
      const totalMeals = certs.reduce((sum, c) => sum + (c.estimated_meals || 0), 0);

      res.json({
        certificates: certs,
        stats: {
          total_certificates: certs.length,
          total_food_rescued_kg: totalFoodRescued,
          estimated_meals_contributed: totalMeals,
          active_valid_count: certs.filter(c => c.status === 'valid').length,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Public: Verify a Certificate by Certificate Number or Token (No auth required)
  async verifyCertificate(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { certNumber } = req.params;
      if (!certNumber) {
        res.status(400).json({ found: false, status: 'not_found', error: 'Certificate number required' });
        return;
      }

      // Lookup by certificate_number or by id
      const cert =
        db.getCertificateByNumber(certNumber) ||
        db.getCertificateById(certNumber) ||
        db.getCertificates().find(c => c.verification_token === certNumber);

      if (!cert) {
        res.status(404).json({
          found: false,
          status: 'not_found',
          message: 'Certificate Not Found. This certificate identification does not exist in our official verification registry.',
        });
        return;
      }

      // Safe public payload (does not expose private phone/email or sensitive info)
      res.json({
        found: true,
        status: cert.status, // 'valid' | 'revoked'
        certificate_number: cert.certificate_number,
        donor_display_name: cert.donor_display_name,
        donor_organization_name: cert.donor_organization_name,
        food_items: cert.food_items,
        food_quantity_kg: cert.food_quantity_kg,
        estimated_meals: cert.estimated_meals,
        ngo_name: cert.ngo_name,
        district: cert.district,
        state: cert.state,
        completion_date: cert.completion_date,
        issue_date: cert.issue_date,
        revoked_reason: cert.status === 'revoked' ? cert.revoked_reason : undefined,
        verified_at: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Get specific certificate by ID (authorized owner, recipient NGO, or admin only)
  async getCertificateById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const cert = db.getCertificateById(id) || db.getCertificateByNumber(id);

      if (!cert) {
        res.status(404).json({ error: 'Certificate not found' });
        return;
      }

      const isAdmin = req.user?.role === 'admin';
      const isDonorOwner =
        cert.donor_user_id === req.user?.id ||
        (req.donorProfile && cert.donor_id === req.donorProfile.id);
      const isRecipientNgo = Boolean(req.ngoProfile && cert.ngo_id === req.ngoProfile.id);

      if (!isAdmin && !isDonorOwner && !isRecipientNgo) {
        res.status(403).json({ error: 'Not authorized to view this certificate record.' });
        return;
      }

      res.json(cert);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Generate & Stream High-Resolution A4 Landscape PDF Certificate
  async downloadCertificatePdf(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const cert = db.getCertificateById(id) || db.getCertificateByNumber(id);

      if (!cert) {
        res.status(404).json({ error: 'Certificate not found' });
        return;
      }

      const doc = new PDFDocument({
        layout: 'landscape',
        size: 'A4',
        margin: 40,
        info: {
          Title: `FoodRescue Impact Certificate - ${cert.certificate_number}`,
          Author: 'FoodRescue (AnnaSetu) Karnataka',
          Subject: 'Official Digital Food Donation Recognition',
        },
      });

      // Stream PDF response
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="FoodRescue-Impact-Certificate-${cert.certificate_number}.pdf"`
      );

      doc.pipe(res);

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;

      // 1. Background Fill (Warm Ivory)
      doc.rect(0, 0, pageWidth, pageHeight).fill('#FFFDF9');

      // 2. Elegant Double Border (Deep Navy & Coral/Gold)
      // Outer Navy Border
      doc.lineWidth(4).strokeColor('#17243A').rect(20, 20, pageWidth - 40, pageHeight - 40).stroke();
      // Inner Gold Border
      doc.lineWidth(1.5).strokeColor('#D4AF37').rect(26, 26, pageWidth - 52, pageHeight - 52).stroke();

      // 3. Corner Accents
      const drawCorner = (x: number, y: number, rotX: number, rotY: number) => {
        doc.save();
        doc.lineWidth(2).strokeColor('#F47745');
        doc.moveTo(x, y).lineTo(x + rotX * 30, y).stroke();
        doc.moveTo(x, y).lineTo(x, y + rotY * 30).stroke();
        doc.restore();
      };
      drawCorner(32, 32, 1, 1);
      drawCorner(pageWidth - 32, 32, -1, 1);
      drawCorner(32, pageHeight - 32, 1, -1);
      drawCorner(pageWidth - 32, pageHeight - 32, -1, -1);

      // 4. Header: Logo & Organization Title
      doc.fontSize(16).fillColor('#F47745').font('Helvetica-Bold')
        .text('ANNASETU  •  FOODRESCUE', 0, 50, { align: 'center', characterSpacing: 2 });

      doc.fontSize(9).fillColor('#6B7280').font('Helvetica')
        .text('Karnataka Smart Surplus Food Redistribution Grid', 0, 70, { align: 'center' });

      // 5. Main Certificate Title
      doc.moveDown(0.8);
      doc.fontSize(28).fillColor('#17243A').font('Helvetica-Bold')
        .text('CERTIFICATE OF APPRECIATION', 0, 100, { align: 'center', characterSpacing: 1.5 });

      doc.fontSize(12).fillColor('#D4AF37').font('Helvetica-Bold')
        .text('DIGITAL FOOD DONATION RECOGNITION', 0, 134, { align: 'center', characterSpacing: 1 });

      // 6. Presentation Line
      doc.fontSize(11).fillColor('#4B5563').font('Helvetica')
        .text('This certificate is proudly presented to', 0, 168, { align: 'center' });

      // 7. Donor Name (Prominent & Elegant)
      doc.fontSize(24).fillColor('#17243A').font('Helvetica-Bold')
        .text(cert.donor_display_name.toUpperCase(), 0, 192, { align: 'center' });

      // Divider line under donor name
      const nameWidth = doc.widthOfString(cert.donor_display_name.toUpperCase());
      const lineStartX = Math.max(pageWidth / 2 - nameWidth / 2 - 20, 180);
      const lineEndX = Math.min(pageWidth / 2 + nameWidth / 2 + 20, pageWidth - 180);
      doc.lineWidth(1).strokeColor('#F47745').moveTo(lineStartX, 222).lineTo(lineEndX, 222).stroke();

      // 8. Recognition Description
      doc.fontSize(11).fillColor('#374151').font('Helvetica')
        .text(
          'In recognition of your valuable contribution to food redistribution and your commitment to reducing\nfood waste and supporting vulnerable communities in need.',
          60,
          234,
          { align: 'center', lineGap: 3 }
        );

      // 9. Verified Impact Summary Table / Box
      const boxY = 280;
      doc.roundedRect(60, boxY, pageWidth - 120, 84, 8)
        .fillAndStroke('#F7F5F0', '#E5E7EB');

      const colW = (pageWidth - 120) / 4;
      const details = [
        { label: 'FOOD ITEMS DONATED', value: cert.food_items },
        { label: 'QUANTITY DONATED', value: `${cert.food_quantity_kg} kg` },
        { label: 'ESTIMATED MEALS', value: `~${cert.estimated_meals} Meals` },
        { label: 'BENEFICIARY NGO', value: cert.ngo_name },
      ];

      details.forEach((item, idx) => {
        const itemX = 70 + idx * colW;
        doc.fontSize(8).fillColor('#6B7280').font('Helvetica-Bold')
          .text(item.label, itemX, boxY + 14, { width: colW - 20, align: 'center' });

        doc.fontSize(11).fillColor('#17243A').font('Helvetica-Bold')
          .text(item.value, itemX, boxY + 34, { width: colW - 20, align: 'center' });
      });

      // 10. Thank You Message
      doc.fontSize(10.5).fillColor('#F47745').font('Helvetica-Bold')
        .text('“Your contribution makes a difference. Together, we turn surplus food into hope.”', 0, 382, {
          align: 'center',
        });

      // 11. Footer: Signatures, Certificate ID, Verification & QR info
      const footerY = 416;

      // Left: Authorized Representative
      doc.fontSize(10).fillColor('#17243A').font('Helvetica-Bold')
        .text('State Redistribution Directorate', 70, footerY);
      doc.fontSize(8.5).fillColor('#6B7280').font('Helvetica')
        .text('Authorized FoodRescue Officer', 70, footerY + 14);
      doc.fontSize(8).fillColor('#9CA3AF').font('Helvetica')
        .text(`Region: ${cert.district}, ${cert.state}`, 70, footerY + 28);

      // Center: Issue Date & Status
      doc.fontSize(8.5).fillColor('#6B7280').font('Helvetica')
        .text(`Completion Date: ${new Date(cert.completion_date).toLocaleDateString('en-IN')}`, 0, footerY, { align: 'center' });
      doc.fontSize(8.5).fillColor('#6B7280').font('Helvetica')
        .text(`Issued Date: ${new Date(cert.issue_date).toLocaleDateString('en-IN')}`, 0, footerY + 14, { align: 'center' });
      const statusLabel = cert.status === 'valid' ? 'STATUS: OFFICIALLY VERIFIED' : 'STATUS: REVOKED';
      const statusColor = cert.status === 'valid' ? '#059669' : '#DC2626';
      doc.fontSize(9).fillColor(statusColor).font('Helvetica-Bold')
        .text(statusLabel, 0, footerY + 28, { align: 'center' });

      // Right: Certificate ID & Verification URL
      const rightX = pageWidth - 260;
      doc.fontSize(9.5).fillColor('#17243A').font('Helvetica-Bold')
        .text(`Certificate ID: ${cert.certificate_number}`, rightX, footerY, { width: 190, align: 'right' });
      doc.fontSize(8).fillColor('#6B7280').font('Helvetica')
        .text('Scan or verify online at:', rightX, footerY + 14, { width: 190, align: 'right' });
      doc.fontSize(8).fillColor('#2563EB').font('Helvetica-Bold')
        .text(`/verify-certificate?id=${cert.certificate_number}`, rightX, footerY + 26, {
          width: 190,
          align: 'right',
        });

      // Finalize the PDF
      doc.end();
    } catch (err: any) {
      console.error('PDF error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to generate PDF certificate' });
      }
    }
  },

  // Admin: Get all certificates with filters
  async getAllCertificatesAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { search, status } = req.query;
      let certs = db.getCertificates();

      if (status && (status === 'valid' || status === 'revoked')) {
        certs = certs.filter(c => c.status === status);
      }

      if (search && typeof search === 'string') {
        const q = search.toLowerCase();
        certs = certs.filter(
          c =>
            c.certificate_number.toLowerCase().includes(q) ||
            c.donor_display_name.toLowerCase().includes(q) ||
            c.ngo_name.toLowerCase().includes(q) ||
            c.district.toLowerCase().includes(q)
        );
      }

      res.json(certs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Admin: Revoke certificate with reason
  async revokeCertificateAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!reason || !reason.trim()) {
        res.status(400).json({ error: 'A valid revocation reason must be provided.' });
        return;
      }

      const cert = db.revokeCertificate(id, reason.trim());
      if (!cert) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      // Record in Admin Audit Log
      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: 'CERTIFICATE_REVOCATION',
        entity_type: 'CERTIFICATE',
        entity_id: cert.id,
        details: `Revoked certificate ${cert.certificate_number}. Reason: ${reason.trim()}`,
      });

      res.json({
        message: `Certificate ${cert.certificate_number} has been revoked.`,
        certificate: cert,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // Admin: Manually generate certificate for completed donation
  async generateCertificateAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId } = req.params;
      const donation = db.getDonationById(donationId);

      if (!donation) {
        res.status(404).json({ error: 'Donation not found' });
        return;
      }

      if (donation.status !== 'completed') {
        res.status(400).json({
          error: 'Only completed and verified donations can receive impact certificates.',
        });
        return;
      }

      const existing = db.getCertificateByDonationId(donationId);
      if (existing) {
        res.json({
          message: 'Certificate already exists for this donation.',
          certificate: existing,
        });
        return;
      }

      const donorProf = db.getDonorProfileById(donation.donor_id);
      const donorUser = donorProf ? db.getUserById(donorProf.user_id) : undefined;
      const ngoProf = db.getNGOProfileById(donation.accepted_by_ngo_id || '') || db.getNGOProfiles()[0];
      const certNumber = db.generateNextCertificateNumber();

      const newCert = db.createCertificate({
        certificate_number: certNumber,
        donation_id: donation.id,
        donor_id: donation.donor_id,
        donor_user_id: donorProf ? donorProf.user_id : donation.donor_id,
        ngo_id: ngoProf?.id || 'ngo',
        donor_display_name: donorProf?.organization_name || donorUser?.name || 'Valued Food Donor',
        donor_organization_name: donorProf?.organization_name,
        food_items: donation.food_name,
        food_quantity_kg: donation.quantity_kg,
        estimated_meals: donation.meals_count || Math.round(donation.quantity_kg * 2.5),
        ngo_name: ngoProf?.ngo_name || 'Karnataka Food Welfare Partner',
        district: donorProf?.district || 'Bagalkote',
        state: 'Karnataka, India',
        completion_date: donation.updated_at || new Date().toISOString(),
        issue_date: new Date().toISOString(),
        verification_token: uuidv4(),
        status: 'valid',
      });

      db.addAdminLog({
        admin_id: req.user?.id || 'admin',
        admin_name: req.user?.name || 'Administrator',
        action: 'CERTIFICATE_GENERATED_MANUAL',
        entity_type: 'CERTIFICATE',
        entity_id: newCert.id,
        details: `Generated impact certificate ${certNumber} for donation ${donation.food_name}.`,
      });

      res.json({
        message: 'Certificate generated successfully!',
        certificate: newCert,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
