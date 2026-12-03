/**
 * Turn database documents into the JSON shape the frontend uses.
 * Works with plain objects from `.lean()` queries (faster than full documents).
 */

const discountPercent = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

/** Product -> API object. `category` is expected to be populated with { _id, name, slug }. */
export function serializeProduct(p) {
  if (!p) return null;
  const cat = p.category && typeof p.category === 'object' && 'slug' in p.category ? p.category : null;

  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    // `category` stays a slug for backwards compatibility with the storefront links.
    category: cat ? cat.slug : String(p.category),
    categoryId: cat ? String(cat._id) : String(p.category),
    categoryName: cat ? cat.name : undefined,
    price: p.price,
    mrp: p.mrp,
    discountPercent: discountPercent(p.price, p.mrp),
    stock: p.stock,
    inStock: p.stock > 0,
    images: p.images,
    shortDescription: p.shortDescription,
    ...(p.description !== undefined && { description: p.description }),
    ...(p.highlights !== undefined && { highlights: p.highlights }),
    ...(p.specifications !== undefined && {
      // .lean() gives a plain object; a hydrated document's .toObject() gives a Map (which JSON turns into {}).
      specifications: p.specifications instanceof Map ? Object.fromEntries(p.specifications) : p.specifications,
    }),
    tags: p.tags,
    rating: p.rating,
    numRatings: p.numRatings,
    ratingsAreDemo: p.ratingsAreDemo,
    isFeatured: p.isFeatured,
    isBestSeller: p.isBestSeller,
    isDeal: p.isDeal,
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function serializeCategory(c, productCount) {
  return {
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    description: c.description,
    image: c.image,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    ...(productCount !== undefined && { productCount }),
  };
}

export function serializeAddress(a) {
  return {
    id: String(a._id),
    label: a.label || 'Home',
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 || '',
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    isDefault: Boolean(a.isDefault),
  };
}

export function serializeUser(u) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    addresses: (u.addresses || []).map(serializeAddress),
    createdAt: u.createdAt,
  };
}
