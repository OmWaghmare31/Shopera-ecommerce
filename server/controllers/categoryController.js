import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeCategory } from '../utils/serializers.js';
import { isValidId, pick, slugify, sanitizeCategoryInput } from '../utils/helpers.js';

const EDITABLE_FIELDS = ['name', 'slug', 'description', 'image', 'sortOrder', 'isActive'];

const findByIdOrSlug = (idOrSlug) =>
  Category.findOne(isValidId(idOrSlug) ? { _id: idOrSlug } : { slug: String(idOrSlug).toLowerCase() });

/** GET /api/categories - active categories with their number of active products */
export const getCategories = asyncHandler(async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  res.json({ success: true, data: categories.map((c) => serializeCategory(c, countMap.get(String(c._id)) || 0)) });
});

/** GET /api/categories/:id (id or slug) */
export const getCategory = asyncHandler(async (req, res) => {
  const category = await findByIdOrSlug(req.params.id).lean();
  if (!category || !category.isActive) throw new ApiError(404, 'Category not found');
  const productCount = await Product.countDocuments({ category: category._id, isActive: true });
  res.json({ success: true, data: serializeCategory(category, productCount) });
});

/** POST /api/categories (admin) */
export const createCategory = asyncHandler(async (req, res) => {
  const data = sanitizeCategoryInput(pick(req.body, EDITABLE_FIELDS), { isCreate: true });
  data.slug = slugify(data.slug || data.name);
  if (!data.slug) throw new ApiError(400, 'Category name is required');

  const category = await Category.create(data);
  res.status(201).json({ success: true, data: serializeCategory(category) });
});

/** PUT /api/categories/:id (admin) */
export const updateCategory = asyncHandler(async (req, res) => {
  const category = await findByIdOrSlug(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const data = sanitizeCategoryInput(pick(req.body, EDITABLE_FIELDS));
  if (data.slug !== undefined) data.slug = slugify(data.slug);
  category.set(data);
  await category.save();
  res.json({ success: true, data: serializeCategory(category) });
});

/** DELETE /api/categories/:id (admin) - refused while products still use the category */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await findByIdOrSlug(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const inUse = await Product.countDocuments({ category: category._id });
  if (inUse > 0) {
    throw new ApiError(400, `Cannot delete "${category.name}": ${inUse} product(s) still belong to it. Move or delete them first, or deactivate the category instead.`);
  }
  await category.deleteOne();
  res.json({ success: true, message: 'Category deleted' });
});
