import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/database.js';
import { User, UserRole } from '../types/index.js';

export interface AuthenticatedRequest extends Request {
  user?: User;
  donorProfile?: any;
  ngoProfile?: any;
  volunteerProfile?: any;
  deliveryPartnerProfile?: any;
}

export function generateToken(user: User): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. No Bearer token provided.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: string };
    const user = db.getUserById(decoded.id);

    if (!user) {
      res.status(401).json({ error: 'User no longer exists.' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account has been suspended by administration.' });
      return;
    }

    req.user = user;

    if (user.role === 'donor') {
      req.donorProfile = db.getDonorProfileByUserId(user.id);
    } else if (user.role === 'ngo') {
      req.ngoProfile = db.getNGOProfileByUserId(user.id);
    } else if (user.role === 'volunteer') {
      req.volunteerProfile = db.getVolunteerProfileByUserId(user.id);
    } else if (user.role === 'delivery_partner') {
      req.deliveryPartnerProfile = db.getDeliveryPartnerByUserId(user.id);
    }

    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function optionalAuthenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: string };
    const user = db.getUserById(decoded.id);

    if (user && user.status !== 'suspended') {
      req.user = user;
      if (user.role === 'donor') {
        req.donorProfile = db.getDonorProfileByUserId(user.id);
      } else if (user.role === 'ngo') {
        req.ngoProfile = db.getNGOProfileByUserId(user.id);
      } else if (user.role === 'volunteer') {
        req.volunteerProfile = db.getVolunteerProfileByUserId(user.id);
      } else if (user.role === 'delivery_partner') {
        req.deliveryPartnerProfile = db.getDeliveryPartnerByUserId(user.id);
      }
    }
  } catch (err) {
    // Continue as guest
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role) && req.user.role !== 'admin') {
      res.status(403).json({
        error: `Forbidden. This action requires one of the following roles: ${allowedRoles.join(', ')}`,
      });
      return;
    }

    next();
  };
}
