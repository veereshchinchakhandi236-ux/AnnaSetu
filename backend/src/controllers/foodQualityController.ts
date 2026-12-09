import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/database.js';
import { config } from '../config.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { freshCheckVisionService } from '../services/freshCheckVisionService.js';
import { QRTrackingService } from '../services/qrTrackingService.js';
import { VisualAssessmentLabel } from '../types/index.js';

export const foodQualityController = {
  // POST /api/food-quality/analyze
  async analyzeFoodImage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required to analyze food images.' });
        return;
      }

      let filePath = '';
      let originalName = 'food_sample.jpg';
      let mimeType = 'image/jpeg';
      let imageUrl = '';

      // 1. If file uploaded via Multer
      if (req.file) {
        filePath = req.file.path;
        originalName = req.file.originalname;
        mimeType = req.file.mimetype;
        imageUrl = `/uploads/food_assessments/${path.basename(req.file.path)}`;
      } else if (req.body.image_base64) {
        // Base64 upload support (e.g. from camera capture)
        const base64Data = req.body.image_base64.replace(/^data:image\/\w+;base64,/, '');
        const ext = req.body.image_base64.includes('image/png') ? 'png' : 'jpg';
        mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
        originalName = req.body.filename || `camera_capture_${Date.now()}.${ext}`;

        const uploadDir = path.join(config.uploadDir, 'food_assessments');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }

        const fileName = `${uuidv4()}.${ext}`;
        filePath = path.join(uploadDir, fileName);
        fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
        imageUrl = `/uploads/food_assessments/${fileName}`;
      } else {
        res.status(400).json({ error: 'Please provide a food image file or base64 data to analyze.' });
        return;
      }

      // 2. Perform AI visual analysis
      const analysis = await freshCheckVisionService.analyzeFoodImage(filePath, originalName, mimeType);

      // 3. Persist assessment record in database
      const donorName = req.donorProfile?.organization_name || req.user.name;
      const newAssessment = db.createFoodAssessment({
        donation_id: req.body.donation_id || undefined,
        donor_id: req.user.id,
        donor_name: donorName,
        image_storage_path: filePath,
        image_url: imageUrl,
        detected_food_category: analysis.detected_food_category,
        is_food: analysis.is_food,
        visual_assessment: analysis.visual_assessment,
        visible_observations: analysis.visible_observations,
        ai_recommendation: analysis.ai_recommendation,
        confidence_label: analysis.confidence_label,
        requires_human_inspection: true,
        human_inspection_status: 'pending',
        assessment_timestamp: new Date().toISOString(),
        storage_guidance: analysis.storage_guidance,
        fssai_guidelines: analysis.fssai_guidelines,
        disclaimer: analysis.disclaimer,
      });

      // 4. If donation_id was provided, link immediately
      if (req.body.donation_id) {
        db.linkAssessmentToDonation(newAssessment.id, req.body.donation_id);
      }

      res.status(200).json({
        message: 'Food image analysis completed successfully.',
        assessment: newAssessment,
        ai_details: {
          model: analysis.model_used,
          confidence: analysis.confidence_label,
          requires_human_inspection: true,
        },
      });
    } catch (err: any) {
      console.error('Food quality analysis error:', err);
      res.status(500).json({ error: err.message || 'Failed to analyze food image.' });
    }
  },

  // POST /api/food-quality/inspect/:id
  async recordManualInspection(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user || (req.user.role !== 'ngo' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Only authorized NGOs and Administrators can record food safety inspections.' });
        return;
      }

      const { id } = req.params;
      const { status, notes } = req.body;

      if (!status || (status !== 'inspected_accepted' && status !== 'inspected_rejected')) {
        res.status(400).json({
          error: "Invalid inspection status. Must be 'inspected_accepted' or 'inspected_rejected'.",
        });
        return;
      }

      const inspectorName = req.ngoProfile?.ngo_name || req.user.name;
      const updated = db.recordFoodInspection(id, {
        human_inspection_status: status,
        inspector_id: req.user.id,
        inspector_name: inspectorName,
        inspection_notes: notes || 'Inspection completed according to food hygiene standard.',
      });

      if (!updated) {
        res.status(404).json({ error: 'Assessment not found.' });
        return;
      }

      if (updated.donation_id) {
        try {
          QRTrackingService.recordLifecycleEvent({
            donationId: updated.donation_id,
            eventType: 'FOOD_INSPECTION_COMPLETED',
            trackingStatus: 'inspected',
            responsibleUserId: req.user.id,
            responsibleUserName: inspectorName,
            responsibleRole: req.user.role,
            inspectionReferenceId: updated.id,
            notes: `${status === 'inspected_accepted' ? 'Passed Human Inspection' : 'Rejected on Human Inspection'}: ${updated.inspection_notes}`,
            notifyTitle: 'Food Safety Inspection Completed',
            notifyMessage: `${inspectorName} recorded manual inspection as ${status === 'inspected_accepted' ? 'Accepted' : 'Rejected'}.`,
          });
        } catch {
          // Non-blocking
        }
      }

      res.json({
        message: `Food inspection outcome recorded as ${status === 'inspected_accepted' ? 'Accepted' : 'Rejected'}.`,
        assessment: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // POST /api/food-quality/:id/link-donation
  async linkToDonation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { donation_id } = req.body;

      if (!donation_id) {
        res.status(400).json({ error: 'Please provide donation_id to link.' });
        return;
      }

      const assessment = db.getFoodAssessmentById(id);
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found.' });
        return;
      }

      if (req.user?.role !== 'admin' && assessment.donor_id !== req.user?.id) {
        res.status(403).json({ error: 'Not authorized to link this food assessment.' });
        return;
      }

      const linked = db.linkAssessmentToDonation(id, donation_id);
      if (!linked) {
        res.status(404).json({ error: 'Assessment not found.' });
        return;
      }

      try {
        QRTrackingService.ensureQRForDonation(donation_id);
        if (assessment.human_inspection_status !== 'pending') {
          QRTrackingService.recordLifecycleEvent({
            donationId: donation_id,
            eventType: 'FOOD_INSPECTION_COMPLETED',
            trackingStatus: 'inspected',
            responsibleUserId: assessment.inspector_id || req.user?.id || 'inspector',
            responsibleUserName: assessment.inspector_name || 'Authorized Inspector',
            responsibleRole: 'ngo',
            inspectionReferenceId: assessment.id,
            notes: assessment.inspection_notes || 'Linked completed food safety inspection.',
          });
        }
      } catch {
        // Non-blocking
      }

      res.json({ message: 'Assessment linked to donation successfully.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // GET /api/food-quality/:id
  async getAssessmentById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const assessment = db.getFoodAssessmentById(id);
      if (!assessment) {
        res.status(404).json({ error: 'Assessment record not found.' });
        return;
      }

      const isAuthorized =
        req.user?.role === 'admin' ||
        req.user?.role === 'ngo' ||
        assessment.donor_id === req.user?.id;
      if (!isAuthorized) {
        res.status(403).json({ error: 'Not authorized to view this assessment.' });
        return;
      }

      res.json(assessment);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // GET /api/food-quality/donation/:donationId
  async getAssessmentByDonationId(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { donationId } = req.params;
      const assessment = db.getFoodAssessmentByDonationId(donationId);
      if (!assessment) {
        res.status(404).json({ error: 'No food quality assessment found for this donation.' });
        return;
      }

      const isAuthorized =
        req.user?.role === 'admin' ||
        req.user?.role === 'ngo' ||
        assessment.donor_id === req.user?.id;
      if (!isAuthorized) {
        res.status(403).json({ error: 'Not authorized to view this assessment.' });
        return;
      }

      res.json(assessment);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // GET /api/food-quality/my-assessments
  async getMyAssessments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const list = db.getFoodAssessmentsByDonorId(req.user.id);
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // GET /api/food-quality/analytics (Admin only)
  async getAdminQualityAnalytics(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const analytics = db.getFoodQualityAnalytics();
      const recent = db.getFoodAssessments().slice(0, 10);
      res.json({
        ...analytics,
        recent_assessments: recent,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};
