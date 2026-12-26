import express from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { skill, type, search } = req.query;
    const conditions = [];
    const params = [];

    if (skill) {
      conditions.push('lr.skill_slug = ?');
      params.push(String(skill));
    }
    if (type) {
      conditions.push('lr.resource_type = ?');
      params.push(String(type));
    }
    if (search) {
      conditions.push('(lr.title LIKE ? OR lr.summary LIKE ?)');
      params.push(`%${String(search)}%`, `%${String(search)}%`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `SELECT lr.*, s.name AS skill_name
       FROM learning_resources lr
       LEFT JOIN skills s ON s.slug = lr.skill_slug
       ${whereClause}
       ORDER BY lr.is_offline_local DESC, lr.id ASC`,
      params
    );

    res.json({ resources: rows });
  })
);

export default router;
