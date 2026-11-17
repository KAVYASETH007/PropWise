import express from 'express';
import User from '../models/User.js';
import Property from '../models/Property.js'; 
import { sendAlertEmail } from '../utils/sendEmail.js';

import { 
  registerUser,
  getAllUsers, 
  updateUser, 
  deleteUser, 
  getUserDashboardStats,
  saveComparison, 
  getSavedComparisons 
} from '../controllers/authController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Dashboard Stats Route (Must be before the /:id routes)
router.get('/dashboard-stats', protect, getUserDashboardStats);

// Saved Comparisons Routes (Placed safely before /:userId routes)
router.post('/comparisons', protect, saveComparison);
router.get('/comparisons', protect, getSavedComparisons);

// ---> Get & Save Property Alert / Search Feedback Preferences <---
router.get('/alert-preferences', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id || req.user.id).select('alertPreferences notifications');
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({
      alertPreferences: user.alertPreferences || {
        enabled: false,
        areas: [],
        propertyTypes: [],
        listingPurpose: 'All',
        feedbackNote: ''
      },
      unreadNotificationsCount: (user.notifications || []).filter(n => !n.isRead).length
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load alert preferences', error: error.message });
  }
});

router.post('/alert-preferences', protect, async (req, res) => {
  try {
    const { enabled, areas, propertyTypes, listingPurpose, feedbackNote, skipped } = req.body;
    const user = await User.findById(req.user._id || req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const matchedPropsForEmail = [];

    if (skipped) {
      user.alertPreferences = {
        ...(user.alertPreferences || {}),
        skippedAt: new Date()
      };
    } else {
      const cleanAreas = Array.isArray(areas) ? areas.filter(Boolean) : [];
      const cleanTypes = Array.isArray(propertyTypes) ? propertyTypes.filter(Boolean) : [];

      user.alertPreferences = {
        enabled: enabled !== undefined ? Boolean(enabled) : true,
        areas: cleanAreas,
        propertyTypes: cleanTypes,
        listingPurpose: listingPurpose || 'All',
        feedbackNote: feedbackNote || '',
        skippedAt: null,
        updatedAt: new Date()
      };

      // Immediately check existing properties in the database so the user gets instant matches in their Alerts tab
      const allProps = await Property.find({ status: { $ne: 'Private' } }).populate('areaId');
      const existingNotifPropIds = new Set(
        (user.notifications || []).map(n => (n.propertyId ? n.propertyId.toString() : ''))
      );

      for (const prop of allProps) {
        const propAreaName = (prop.areaId?.name || prop.customArea || 'Delhi-NCR').trim();
        const areaLower = propAreaName.toLowerCase();
        const titleLower = (prop.title || '').toLowerCase();
        const propTypeLower = (prop.type || '').toLowerCase();
        const propPurposeLower = (prop.listingPurpose || 'Sale').toLowerCase();
        const prefPurposeLower = (listingPurpose || 'All').toLowerCase();

        const matchesArea =
          cleanAreas.length === 0 ||
          cleanAreas.some(pa => {
            const p = pa.toLowerCase().trim();
            return areaLower.includes(p) || p.includes(areaLower) || titleLower.includes(p);
          });

        const matchesType =
          cleanTypes.length === 0 ||
          cleanTypes.some(pt => {
            const t = pt.toLowerCase().trim();
            return propTypeLower.includes(t) || t.includes(propTypeLower);
          });

        const matchesPurpose =
          prefPurposeLower === 'all' ||
          ((prefPurposeLower === 'buy' || prefPurposeLower === 'sale' || prefPurposeLower === 'sell') &&
            (propPurposeLower === 'sale' || propPurposeLower === 'sell')) ||
          prefPurposeLower === propPurposeLower;

        if (matchesArea && matchesType && matchesPurpose) {
          const priceDisplay =
            prop.listingPurpose === 'Rent' ? `₹${prop.rentAmount}/mo` : `₹${prop.price}`;

          matchedPropsForEmail.push({
            id: prop._id,
            title: prop.title,
            areaName: propAreaName,
            type: prop.type,
            priceDisplay
          });

          if (!existingNotifPropIds.has(prop._id.toString())) {
            user.notifications = user.notifications || [];
            user.notifications.unshift({
              title: `Matched ${prop.type || 'Property'} in ${propAreaName}`,
              message: `"${prop.title}" (${priceDisplay}) in ${propAreaName} matches your saved alert preferences!`,
              propertyId: prop._id,
              areaName: propAreaName,
              isRead: false,
              createdAt: new Date()
            });
            existingNotifPropIds.add(prop._id.toString());
          }
        }
      }
    }

    await user.save();

    // Send an immediate SMTP Email Confirmation (plus top matched listings) when user saves preferences
    if (!skipped && user.email) {
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const areasLabel = user.alertPreferences.areas?.length
        ? user.alertPreferences.areas.join(', ')
        : 'All Delhi-NCR Corridors';
      const typesLabel = user.alertPreferences.propertyTypes?.length
        ? user.alertPreferences.propertyTypes.join(', ')
        : 'All Property Types';

      const matchedHtmlList = matchedPropsForEmail.slice(0, 4).map(
        p => `
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 10px;">
            <div style="font-weight: bold; color: #0f172a; font-size: 14px;">${p.title}</div>
            <div style="font-size: 12px; color: #475569; margin-top: 4px;">
              📍 ${p.areaName} &nbsp;|&nbsp; 🏢 ${p.type} &nbsp;|&nbsp; <strong style="color: #059669;">${p.priceDisplay}</strong>
            </div>
            <a href="${frontendUrl}/property/${p.id}" style="display: inline-block; margin-top: 6px; font-size: 12px; color: #2563eb; font-weight: bold; text-decoration: none;">View Property →</a>
          </div>
        `
      ).join('');

      sendAlertEmail({
        to: user.email,
        subject: `🔔 PropWise Alerts Activated: ${areasLabel}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
            <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
              <h2 style="margin: 0; font-size: 18px;">PropWise Property Alerts Activated</h2>
              <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">You will receive instant emails whenever matching properties are listed.</p>
            </div>
            <div style="padding: 24px; background: #ffffff; color: #1e293b;">
              <p style="margin-top: 0;">Hi <strong>${user.name}</strong>,</p>
              <p>Your real estate alert preferences have been saved on PropWise:</p>
              <ul style="font-size: 14px; color: #334155; line-height: 1.6;">
                <li><strong>Preferred Areas:</strong> ${areasLabel}</li>
                <li><strong>Property Types:</strong> ${typesLabel}</li>
                <li><strong>Looking To:</strong> ${user.alertPreferences.listingPurpose || 'All'}</li>
              </ul>
              ${
                matchedPropsForEmail.length > 0
                  ? `<h3 style="font-size: 15px; color: #0f172a; margin-top: 20px;">🔥 ${matchedPropsForEmail.length} Matching Properties Live Right Now:</h3>${matchedHtmlList}`
                  : `<p style="font-size: 13px; color: #64748b;">We will email you the moment a new property matching your criteria is listed!</p>`
              }
              <a href="${frontendUrl}/properties" style="display: inline-block; margin-top: 14px; background: #059669; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; font-size: 13px;">Browse All Properties on PropWise</a>
            </div>
          </div>
        `
      });
    }

    // Populate property details inside notifications before returning to frontend
    const populatedUser = await User.findById(user._id)
      .populate('notifications.propertyId', 'title price rentAmount listingPurpose customArea type images');

    res.status(200).json({
      message: skipped
        ? 'Alert setup skipped for now.'
        : 'Property alert preferences saved! Check the Alerts button for matched properties.',
      alertPreferences: populatedUser.alertPreferences,
      notifications: populatedUser.notifications || []
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to save alert preferences', error: error.message });
  }
});

// ---> Fetch & Mark User Notifications (Triggered when new matching properties are listed) <---
router.get('/notifications', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id || req.user.id)
      .populate('notifications.propertyId', 'title price rentAmount listingPurpose customArea type images');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const sorted = [...(user.notifications || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    res.json(sorted);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch notifications', error: error.message });
  }
});

router.patch('/notifications/read', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id || req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (Array.isArray(user.notifications)) {
      user.notifications.forEach(n => {
        n.isRead = true;
      });
      await user.save();
    }

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notifications', error: error.message });
  }
});

// Admin-only routes to get all users and create a new user
router.get('/', protect, requireAdmin, getAllUsers);
router.post('/', protect, requireAdmin, registerUser);

// Admin-only routes to update and delete users
router.put('/:id', protect, requireAdmin, updateUser);
router.delete('/:id', protect, requireAdmin, deleteUser);

// Toggle Shortlist Route
router.post('/:userId/shortlist', async (req, res) => {
  try {
    const { userId } = req.params;
    const { propertyId } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.shortlist) {
      user.shortlist = [];
    }

    const index = user.shortlist.indexOf(propertyId);
    if (index > -1) {
      user.shortlist.splice(index, 1);
      await user.save();

      await Property.findByIdAndUpdate(propertyId, {
        $inc: { 'userInterest.shortlists': -1 }
      }).catch(err => console.error('Silent error decreasing property shortlists:', err));

      return res.status(200).json({ message: 'Removed from shortlist' });
    } else {
      user.shortlist.push(propertyId);
      await user.save();

      await Property.findByIdAndUpdate(propertyId, {
        $inc: { 'userInterest.shortlists': 1 }
      }).catch(err => console.error('Silent error increasing property shortlists:', err));

      return res.status(200).json({ message: 'Added to shortlist' });
    }
  } catch (error) {
    console.error('Shortlist server error:', error);
    res.status(500).json({ message: 'Server error updating shortlist' });
  }
});

// Get Shortlist Route
router.get('/:userId/shortlist', async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId).populate('shortlist');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json(user.shortlist || []);
  } catch (error) {
    console.error('Fetch shortlist error:', error);
    res.status(500).json({ message: 'Server error fetching shortlist' });
  }
});

export default router;