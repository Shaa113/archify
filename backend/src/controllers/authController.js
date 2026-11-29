import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Blueprint } from '../models/Blueprint.js';
import { Architecture } from '../models/Architecture.js';
import { SimulationRun } from '../models/SimulationRun.js';
import { User } from '../models/User.js';
import { preferencesPatchSchema } from '../services/architectureValidation.js';

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  createdAt: user.createdAt
});

const SESSION_COOKIE = 'archify_session';
const sessionCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000
};

const setSessionCookie = (res, user) => {
  res.cookie(SESSION_COOKIE, issueToken(user), sessionCookieOptions);
};

const clearSessionCookie = (res) => {
  const { maxAge, ...clearOptions } = sessionCookieOptions;
  res.clearCookie(SESSION_COOKIE, clearOptions);
};

const issueToken = (user) => jwt.sign(
  { userId: user._id.toString() },
  env.JWT_SECRET,
  { expiresIn: '7d' }
);

const validEmail = (email) =>
  typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const register = async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ status: 'error', message: 'Name must be between 2 and 80 characters.' });
  }
  if (!validEmail(email)) {
    return res.status(400).json({ status: 'error', message: 'A valid email address is required.' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ status: 'error', message: 'Password must be at least 8 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
  }

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12)
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
    }
    throw error;
  }

  setSessionCookie(res, user);
  return res.status(201).json({
    status: 'success',
    user: publicUser(user)
  });
};

export const login = async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!validEmail(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({ status: 'error', message: 'A valid email and password are required.' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ status: 'error', message: 'Invalid email or password.' });
  }

  setSessionCookie(res, user);
  return res.json({
    status: 'success',
    user: publicUser(user)
  });
};

export const logout = async (_req, res) => {
  clearSessionCookie(res);
  return res.json({ status: 'success', message: 'Signed out.' });
};

export const getSession = async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return res.json({ status: 'success', authenticated: false });
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.userId);
    if (!user) {
      clearSessionCookie(res);
      return res.json({ status: 'success', authenticated: false });
    }
    return res.json({ status: 'success', authenticated: true, user: publicUser(user) });
  } catch {
    clearSessionCookie(res);
    return res.json({ status: 'success', authenticated: false });
  }
};

export const getProfile = async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  return res.json({ status: 'success', user: publicUser(user) });
};

export const getPreferences = async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  return res.json({ status: 'success', preferences: user.preferences });
};

export const updatePreferences = async (req, res) => {
  const parsed = preferencesPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ status: 'error', message: parsed.error.issues[0]?.message || 'Preferences are invalid.' });
  }
  const user = await User.findById(req.user.userId);
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  user.preferences = { ...user.preferences?.toObject?.(), ...parsed.data };
  await user.save();
  return res.json({ status: 'success', preferences: user.preferences });
};

export const updateProfile = async (req, res) => {
  const { name, email } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ status: 'error', message: 'Name must be between 2 and 80 characters.' });
  }
  if (!validEmail(email)) {
    return res.status(400).json({ status: 'error', message: 'A valid email address is required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const duplicate = await User.exists({
    email: normalizedEmail,
    _id: { $ne: req.user.userId }
  });
  if (duplicate) {
    return res.status(409).json({ status: 'error', message: 'That email is already in use.' });
  }

  const user = await User.findByIdAndUpdate(
    req.user.userId,
    { name: name.trim(), email: normalizedEmail },
    { new: true, runValidators: true }
  );
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  return res.json({ status: 'success', user: publicUser(user) });
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ status: 'error', message: 'Current password and a new password of at least 8 characters are required.' });
  }

  const user = await User.findById(req.user.userId).select('+passwordHash');
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return res.status(401).json({ status: 'error', message: 'Current password is incorrect.' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  return res.json({ status: 'success', message: 'Password changed successfully.' });
};

export const deleteAccount = async (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({ status: 'error', message: 'Password is required.' });
  }

  const user = await User.findById(req.user.userId).select('+passwordHash');
  if (!user) return res.status(404).json({ status: 'error', message: 'Account not found.' });
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ status: 'error', message: 'Incorrect password.' });
  }

  await Promise.all([
    Blueprint.deleteMany({ userId: user._id.toString() }),
    Architecture.deleteMany({ userId: user._id.toString() }),
    SimulationRun.deleteMany({ userId: user._id.toString() })
  ]);
  await user.deleteOne();
  clearSessionCookie(res);
  return res.json({ status: 'success', message: 'Account deleted successfully.' });
};
