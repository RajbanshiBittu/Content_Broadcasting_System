import User from '../models/user.model.js';
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken";
import dotenv from 'dotenv';
import Schedule from '../models/schedule.model.js';
import { getRotationService } from '../services/rotation.services.js';
import { successResponse, errorResponse } from '../utils/response.handler.js';
import { logError, logInfo } from '../utils/logger.js';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

export const signupController = async (req, res) => {
  try {
    const { name, email, phone, password, role = 'user' } = req.body;

    // Validation
    if (!name || !email || !password) {
      return res.status(400).json({ 
        success: false,
        message: "Name, email, and password are required" 
      });
    }

    // check user exists
    const existing = await User.findByEmail(email);

    if (existing) {
      return res.status(400).json({ 
        success: false,
        message: "User already exists" 
      });
    }

    // hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // insert user with role and phone
    await User.create(name, email, phone, hashedPassword, role);

    return res.status(201).json({
      success: true,
      message: "Signup successful",
    });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const loginController = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({ 
        success: false,
        message: "Email and password are required" 
      });
    }

    const user = await User.findByEmail(email);

    if (!user) {
      return res.status(404).json({ 
        success: false,
        message: "User not found" 
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ 
        success: false,
        message: "Invalid password" 
      });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

export const logoutController = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};


export const getLiveContentController = async (req, res) => {
    try {
        const { teacher_id, subject } = req.query;

        // Validation
        if (!teacher_id || !subject) {
            return errorResponse(res, 400, 'teacher_id and subject query parameters are required');
        }

        // Get live content using rotation service
        const liveContent = await getRotationService.getLiveContent(parseInt(teacher_id, 10), subject);

        if (!liveContent) {
            return successResponse(res, 200, 'No content available', { message: 'No content available' });
        }

        logInfo('Live content retrieved', { teacherId: teacher_id, subject, contentId: liveContent.id });

        return successResponse(res, 200, 'Live content retrieved successfully', liveContent);

    } catch (error) {
        logError('Get live content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};