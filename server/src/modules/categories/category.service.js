/**
 * modules/categories/category.service.js
 *
 * Category management and automatic initial seed data.
 */

import Category from './category.model.js';

export const INITIAL_CATEGORIES = [
  {
    name: 'Books & Academics',
    slug: 'books-academics',
    type: 'item',
    icon: 'BookOpen',
    description: 'Textbooks, competitive exam prep, engineering & medical books, novels.',
    sortOrder: 1,
  },
  {
    name: 'Electronics & Gadgets',
    slug: 'electronics-gadgets',
    type: 'item',
    icon: 'Laptop',
    description: 'Calculators, monitors, cables, chargers, audio gear, lab equipment.',
    sortOrder: 2,
  },
  {
    name: 'Tools & DIY Equipment',
    slug: 'tools-diy',
    type: 'item',
    icon: 'Wrench',
    description: 'Drills, repair kits, painting tools, ladders, automotive tools.',
    sortOrder: 3,
  },
  {
    name: 'Furniture & Living',
    slug: 'furniture-living',
    type: 'item',
    icon: 'Armchair',
    description: 'Study tables, chairs, mattresses, storage racks, lamps.',
    sortOrder: 4,
  },
  {
    name: 'Sports & Fitness',
    slug: 'sports-fitness',
    type: 'item',
    icon: 'Dumbbell',
    description: 'Bicycles, gym weights, badminton & cricket kits, yoga mats.',
    sortOrder: 5,
  },
  {
    name: 'Tutoring & Academic Help',
    slug: 'tutoring-skills',
    type: 'service',
    icon: 'GraduationCap',
    description: 'Coding help, mathematics, languages, test prep, science tutoring.',
    sortOrder: 6,
  },
  {
    name: 'Home & Repair Services',
    slug: 'home-repairs',
    type: 'service',
    icon: 'Hammer',
    description: 'Electrical fixes, plumbing, appliance repair, bike maintenance.',
    sortOrder: 7,
  },
  {
    name: 'Creative & Tech Services',
    slug: 'creative-tech',
    type: 'service',
    icon: 'Palette',
    description: 'Graphic design, photography, video editing, website design.',
    sortOrder: 8,
  },
  {
    name: 'Community Giveaways',
    slug: 'free-giveaways',
    type: 'both',
    icon: 'Gift',
    description: 'Items and clothes freely passed on to neighbours who need them.',
    sortOrder: 9,
  },
];

export class CategoryService {
  /**
   * Seed categories if collection is empty
   */
  static async seedCategories() {
    const count = await Category.countDocuments();
    if (count === 0) {
      await Category.insertMany(INITIAL_CATEGORIES);
      console.log('✅ Seeded default marketplace categories');
    }
  }

  /**
   * Fetch all active categories
   */
  static async getCategories(type) {
    const query = { isActive: true };
    if (type && type !== 'all') {
      query.type = { $in: [type, 'both'] };
    }
    return Category.find(query).sort({ sortOrder: 1, name: 1 });
  }

  /**
   * Get category by slug or id
   */
  static async getCategoryBySlug(slug) {
    return Category.findOne({ slug, isActive: true });
  }
}

