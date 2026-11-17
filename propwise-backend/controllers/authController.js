import User from '../models/User.js';
import Property from '../models/Property.js'; 
import Area from '../models/Area.js';
import Inquiry from '../models/Inquiry.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { OAuth2Client } from 'google-auth-library';

dotenv.config();

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// 1. Register a new user
export const registerUser = async (req, res) => {
  try {
    const { name, email, password, mobileNumber, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      mobileNumber,
      role: role || 'user'
    });

    await newUser.save();

    res.status(201).json({ 
      message: 'User registered successfully!',
      userId: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
};

// 2. Login user
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }

    // If user signed up via Google and has no password set
    if (!user.password && user.googleId) {
      return res.status(400).json({ message: 'This email uses Google Sign-In. Please log in with Google.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user._id, _id: user._id, role: user.role }, 
      process.env.JWT_SECRET, 
      { expiresIn: '3d' }
    );

    res.status(200).json({
      message: 'Logged in successfully',
      token,
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error during login', error: error.message });
  }
};

// 3. Google OAuth Login / Signup
export const googleLogin = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Google token is required.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture: avatar } = payload;

    let user = await User.findOne({ email });

    if (user) {
      // Link Google ID if user registered previously with email/password
      if (!user.googleId) {
        user.googleId = googleId;
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
      }
      await user.save();
    } else {
      // Create new user automatically via Google
      user = new User({
        name,
        email,
        googleId,
        avatar: avatar || '',
        role: 'user',
        mobileNumber: 'Not Provided'
      });
      await user.save();
    }

    const jwtToken = jwt.sign(
      { id: user._id, _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '3d' }
    );

    res.status(200).json({
      message: 'Logged in with Google successfully',
      token: jwtToken,
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Google Auth Error:', error);
    res.status(500).json({ message: 'Server error during Google authentication', error: error.message });
  }
};

// 4. Toggle Property Shortlist & Update Analytics (Both Property & Area Trackers)
export const toggleShortlist = async (req, res) => {
  try {
    const { userId, propertyId } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Support both user.shortlist and user.shortlists schema fields
    const currentList = Array.isArray(user.shortlist) && user.shortlist.length > 0
      ? user.shortlist.map(id => id.toString())
      : Array.isArray(user.shortlists)
      ? user.shortlists.map(id => id.toString())
      : [];

    const isShortlisted = currentList.includes(propertyId.toString());
    const incrementVal = isShortlisted ? -1 : 1;

    const updatedList = isShortlisted
      ? currentList.filter(id => id !== propertyId.toString())
      : [...currentList, propertyId.toString()];

    user.shortlist = updatedList;
    user.shortlists = updatedList;

    const updatedProp = await Property.findByIdAndUpdate(
      propertyId,
      { $inc: { 'userInterest.shortlists': incrementVal } },
      { new: true }
    );

    // Also update the parent Area's tracker count if linked
    if (updatedProp) {
      if (updatedProp.areaId) {
        await Area.findByIdAndUpdate(updatedProp.areaId, {
          $inc: { 'userInterest.shortlists': incrementVal }
        }).catch(() => {});
      } else if (updatedProp.customArea) {
        await Area.findOneAndUpdate(
          { name: { $regex: updatedProp.customArea.trim(), $options: 'i' } },
          { $inc: { 'userInterest.shortlists': incrementVal } }
        ).catch(() => {});
      }
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: isShortlisted ? 'Removed from shortlist' : 'Added to shortlist',
      shortlists: updatedList,
      shortlist: updatedList
    });

  } catch (error) {
    console.error('Shortlist error:', error);
    res.status(500).json({ message: 'Server error updating shortlist', error: error.message });
  }
};

// 5. Admin function to get all users with complete personal activity counts
export const getAllUsers = async (req, res) => {
  try {
    const [users, properties, inquiries] = await Promise.all([
      User.find({}).select('-password').sort({ createdAt: -1 }).lean(),
      Property.find({}).select('ownerId owner user userInterest').lean(),
      Inquiry.find({}).select('sender recipient type status isClosed').lean()
    ]);

    const closedStatuses = ['closed', 'resolved', 'completed', 'cancelled', 'rejected'];

    const enrichedUsers = users.map((u) => {
      const uid = String(u._id);

      // 1. Personal Shortlists (merge/dedupe user.shortlist & user.shortlists)
      const rawShortlists = [
        ...(Array.isArray(u.shortlist) ? u.shortlist : []),
        ...(Array.isArray(u.shortlists) ? u.shortlists : [])
      ].map(id => String(id));
      const uniqueShortlists = [...new Set(rawShortlists)];
      const shortlistCount = uniqueShortlists.length;

      // 2. Personal Saved Comparisons
      const savedComparisonsCount = Array.isArray(u.savedComparisons)
        ? u.savedComparisons.length
        : 0;

      // 3. Personal Listed Properties
      const listedPropertiesCount = properties.filter((p) => {
        const owner = p.ownerId || p.owner || p.user;
        return owner && String(owner) === uid;
      }).length;

      // 4. Personal Active Inquiries & Visits
      const activeUserInquiries = inquiries.filter((inq) => {
        const isParticipant = String(inq.sender) === uid || String(inq.recipient) === uid;
        const isClosed = inq.isClosed || closedStatuses.includes(String(inq.status || '').toLowerCase());
        return isParticipant && !isClosed;
      });

      const visitsCount = activeUserInquiries.filter(
        (inq) => String(inq.type || '').toLowerCase() === 'visit'
      ).length;
      const inquiriesCount = activeUserInquiries.length;

      return {
        ...u,
        shortlist: uniqueShortlists,
        shortlists: uniqueShortlists,
        shortlistCount,
        savedComparisonsCount,
        listedPropertiesCount,
        visitsCount,
        inquiriesCount
      };
    });

    res.status(200).json({
      success: true,
      count: enrichedUsers.length,
      data: enrichedUsers
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Failed to fetch users', error: error.message });
  }
};

// 6. Update user (Admin only)
export const updateUser = async (req, res) => {
  try {
    const { name, email, role } = req.body;
    
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id, 
      { name, email, role }, 
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) return res.status(404).json({ message: 'User not found' });

    res.status(200).json({ success: true, data: updatedUser });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user', error: error.message });
  }
};

// 7. Delete user (Admin only)
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete user', error: error.message });
  }
};

// 8. Get User Dashboard Stats (Active Visits & Active Inquiries until closed by Admin or Owner)
export const getUserDashboardStats = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;

    // Auto-heal any seeded properties missing an ownerId so inquiries never fail
    try {
      const fallbackOwner =
        (await User.findOne({ role: 'admin' })) ||
        (await User.findById(userId));
      if (fallbackOwner) {
        await Property.updateMany(
          { $or: [{ ownerId: { $exists: false } }, { ownerId: null }] },
          { $set: { ownerId: fallbackOwner._id } }
        );
      }
    } catch {
      // Non-blocking
    }
    
    let visits = 0;
    let inquiries = 0;

    try {
      const userFilter = {
        $or: [
          { sender: userId },
          { recipient: userId }
        ]
      };

      const activeStatusFilter = {
        status: {
          $nin: [
            'closed', 'Closed', 'CLOSED',
            'resolved', 'Resolved', 'RESOLVED',
            'completed', 'Completed', 'COMPLETED',
            'cancelled', 'Cancelled', 'CANCELLED',
            'rejected', 'Rejected', 'REJECTED'
          ]
        },
        isClosed: { $ne: true }
      };

      const activeDocs = await Inquiry.find({
        ...userFilter,
        ...activeStatusFilter
      }).lean();

      visits = activeDocs.filter(doc => {
        const t = String(doc.type || '').toLowerCase();
        return t === 'visit' || Boolean(doc.visitDate);
      }).length;

      inquiries = activeDocs.filter(doc => {
        const t = String(doc.type || '').toLowerCase();
        const hasChatMessages =
          (Array.isArray(doc.replies) && doc.replies.length > 0) ||
          (Array.isArray(doc.messages) && doc.messages.length > 0) ||
          Boolean(doc.message && t !== 'visit');
        return t !== 'visit' || hasChatMessages;
      }).length;

      if (inquiries === 0 && activeDocs.length > 0) {
        inquiries = activeDocs.length;
      }
    } catch (inquiryError) {
      console.error('Error fetching inquiries:', inquiryError);
    }

    res.status(200).json({ visits, inquiries });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard stats', error: error.message });
  }
};

// 9. Save a Comparison (Properties or Areas) & Increment Area Tracker Counts in MongoDB
export const saveComparison = async (req, res) => {
  try {
    const { comparisonType, title, itemIds } = req.body;
    const userId = req.user._id || req.user.id;

    if (!itemIds || itemIds.length < 2) {
      return res.status(400).json({ message: 'At least 2 items are required to save a comparison.' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.savedComparisons) {
      user.savedComparisons = [];
    }

    user.savedComparisons.push({
      comparisonType,
      title: title || `${comparisonType} Comparison - ${new Date().toLocaleDateString()}`,
      itemIds
    });

    await user.save();

    // ---> INCREMENT TRACKER COUNTS (userInterest.shortlists) ON AREAS <---
    try {
      const normalizedType = (comparisonType || 'Area').toLowerCase();

      if (normalizedType === 'area') {
        await Area.updateMany(
          { _id: { $in: itemIds } },
          { $inc: { 'userInterest.shortlists': 1 } }
        );
      } else if (normalizedType === 'property') {
        await Property.updateMany(
          { _id: { $in: itemIds } },
          { $inc: { 'userInterest.shortlists': 1 } }
        );

        const comparedProps = await Property.find({ _id: { $in: itemIds } });
        const linkedAreaIds = comparedProps.map(p => p.areaId).filter(Boolean);
        const customAreaNames = comparedProps
          .map(p => (p.customArea || '').trim())
          .filter(Boolean);

        if (linkedAreaIds.length > 0) {
          await Area.updateMany(
            { _id: { $in: linkedAreaIds } },
            { $inc: { 'userInterest.shortlists': 1 } }
          );
        }

        for (const customName of customAreaNames) {
          await Area.updateMany(
            { name: { $regex: customName, $options: 'i' } },
            { $inc: { 'userInterest.shortlists': 1 } }
          );
        }
      }
    } catch (trackerErr) {
      console.error('Non-blocking error updating area trackers:', trackerErr.message);
    }

    res.status(200).json({ 
      success: true, 
      message: 'Comparison saved and tracker counts updated!',
      savedComparisons: user.savedComparisons
    });
  } catch (error) {
    console.error('Error saving comparison:', error);
    res.status(500).json({ message: 'Failed to save comparison', error: error.message });
  }
};

// 10. Get User's Saved Comparisons
export const getSavedComparisons = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const user = await User.findById(userId);
    
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.status(200).json({
      success: true,
      comparisons: user.savedComparisons || []
    });
  } catch (error) {
    console.error('Error fetching comparisons:', error);
    res.status(500).json({ message: 'Failed to fetch saved comparisons', error: error.message });
  }
};

// 11. Admin: Get ALL platform inquiries
export const getAllInquiriesAdmin = async (req, res) => {
  try {
    const inquiries = await Inquiry.find()
      .populate('property', 'title customArea type listingPurpose price rentAmount')
      .populate('sender', 'name email mobileNumber')
      .populate('recipient', 'name email mobileNumber')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: inquiries });
  } catch (error) {
    console.error('Error fetching admin inquiries:', error);
    res.status(500).json({ message: 'Failed to fetch platform inquiries', error: error.message });
  }
};

// 12. Admin / Owner: Update inquiry status
export const updateInquiryStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await Inquiry.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    )
      .populate('property', 'title customArea')
      .populate('sender', 'name email mobileNumber')
      .populate('recipient', 'name email mobileNumber');

    if (!updated) return res.status(404).json({ message: 'Inquiry not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating inquiry status:', error);
    res.status(500).json({ message: 'Failed to update status', error: error.message });
  }
};

// 13. Admin: Delete an inquiry
export const deleteInquiry = async (req, res) => {
  try {
    const deleted = await Inquiry.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Inquiry not found' });
    res.status(200).json({ success: true, message: 'Inquiry deleted successfully' });
  } catch (error) {
    console.error('Error deleting inquiry:', error);
    res.status(500).json({ message: 'Failed to delete inquiry', error: error.message });
  }
};