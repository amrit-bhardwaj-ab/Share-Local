/**
 * modules/categories/category.controller.js
 *
 * HTTP handlers for Categories.
 */

import { CategoryService } from './category.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class CategoryController {
  /**
   * GET /api/v1/categories
   */
  static getAll = asyncHandler(async (req, res) => {
    const { type } = req.query;
    const categories = await CategoryService.getCategories(type);
    return sendSuccess(res, 200, 'Categories retrieved', categories);
  });
}

