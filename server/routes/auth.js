const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const config = require('../config');

// Login route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Development mode - use hardcoded credentials
    if (process.env.NODE_ENV === 'development') {
      const roles = ['admin', 'hr', 'employee'];
      const devUser = roles.reduce((found, role) => {
        const credentials = config.devCredentials[role];
        if (credentials && credentials.email === email && credentials.password === password) {
          return {
            _id: role + '_id', // Unique ID for each role
            email: credentials.email,
            name: role.charAt(0).toUpperCase() + role.slice(1),
            role: role
          };
        }
        return found;
      }, null);

      if (devUser) {
        const token = jwt.sign(
          { 
            userId: devUser._id,
            email: devUser.email,
            role: devUser.role,
            name: devUser.name
          },
          process.env.JWT_SECRET || 'your-secret-key',
          { expiresIn: '24h' }
        );

        return res.json({
          token,
          user: devUser
        });
      }

      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Production mode - check against database
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Register route
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (process.env.NODE_ENV === 'development') {
      return res.status(403).json({ message: 'Registration disabled in development mode' });
    }

    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    user = new User({
      name,
      email,
      password: hashedPassword,
      role: role || 'employee'
    });

    await user.save();

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current user route
router.get('/me', auth, (req, res) => {
  res.json({ user: req.user });
});

// Update profile route
router.put('/profile', auth, async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'development') {
      return res.status(403).json({ message: 'Profile updates disabled in development mode' });
    }

    const { name, email, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name;
    if (email) user.email = email;

    if (currentPassword && newPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    await user.save();

    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Logout route (optional, since JWT is stateless)
router.post('/logout', auth, (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
