/**
 * Seeds MongoDB with the sample categories and products from data/catalog.js.
 *
 *   npm run seed            insert new items, update descriptive fields of existing ones
 *   npm run seed -- --dry   validate everything and show what would happen, write nothing
 *
 * SAFE TO RUN MANY TIMES:
 * - Items are matched by their unique slug, so nothing is ever duplicated.
 * - Stock and rating fields are only set when a product is first inserted.
 *   Re-running the seed never undoes real orders (stock) or real reviews (ratings).
 * - Users, carts, orders and reviews are never touched.
 */
import mongoose from 'mongoose';
import { connectDB, disconnectDB, logDbError } from '../config/db.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { categories, products } from '../data/catalog.js';

const dryRun = process.argv.includes('--dry');

async function seedCategories() {
  const ops = categories.map((c, index) => ({
    updateOne: {
      filter: { slug: c.slug },
      update: { $set: { name: c.name, description: c.description, image: c.image, sortOrder: index, isActive: true } },
      upsert: true,
    },
  }));
  // Validate with the real schema before writing anything.
  await Promise.all(categories.map((c, i) => new Category({ ...c, sortOrder: i }).validate()));
  if (dryRun) return { inserted: '-', existing: '-' };

  const result = await Category.bulkWrite(ops);
  return { inserted: result.upsertedCount, existing: result.matchedCount };
}

async function seedProducts() {
  const categoryIds = new Map((await Category.find().select('slug').lean()).map((c) => [c.slug, c._id]));

  const docs = products.map((p) => {
    const categoryId = categoryIds.get(p.category);
    if (!categoryId && !dryRun) throw new Error(`Unknown category "${p.category}" for product ${p.slug}`);
    const { addedOn, rating, numRatings, stock, category, ...descriptive } = p;
    return { descriptive: { ...descriptive, category: categoryId || new mongoose.Types.ObjectId() }, addedOn, rating, numRatings, stock };
  });

  // Validate every product with the real schema (prices, MRP >= price, images, etc.).
  await Promise.all(
    docs.map((d) =>
      new Product({ ...d.descriptive, rating: d.rating, numRatings: d.numRatings, stock: d.stock })
        .validate()
        .catch((err) => {
          throw new Error(`Invalid product ${d.descriptive.slug}: ${err.message}`);
        })
    )
  );
  if (dryRun) return { inserted: '-', existing: '-' };

  const now = new Date();
  const ops = docs.map((d) => ({
    updateOne: {
      filter: { slug: d.descriptive.slug },
      update: {
        $set: { ...d.descriptive, isActive: true, updatedAt: now },
        // Only on first insert: keeps live stock and real ratings intact on re-runs.
        $setOnInsert: {
          stock: d.stock,
          rating: d.rating,
          numRatings: d.numRatings,
          ratingsAreDemo: true,
          createdAt: new Date(d.addedOn),
        },
      },
      upsert: true,
      timestamps: false, // we set createdAt/updatedAt ourselves (spread dates for "New arrivals")
    },
  }));

  const result = await Product.bulkWrite(ops);
  return { inserted: result.upsertedCount, existing: result.matchedCount };
}

async function main() {
  try {
    await connectDB();
  } catch (error) {
    logDbError(error);
    process.exit(1);
  }

  try {
    // Make sure unique indexes (slug) exist before writing, so duplicates are impossible.
    await Promise.all([Category.init(), Product.init()]);

    console.log(dryRun ? '[seed] DRY RUN - nothing will be written' : '[seed] Seeding sample catalogue...');
    const cat = await seedCategories();
    console.log(`[seed] Categories: ${categories.length} in catalogue, ${cat.inserted} new, ${cat.existing} already existed (refreshed)`);
    const prod = await seedProducts();
    console.log(`[seed] Products:   ${products.length} in catalogue, ${prod.inserted} new, ${prod.existing} already existed (refreshed)`);

    if (!dryRun) {
      const [catCount, prodCount] = await Promise.all([Category.countDocuments(), Product.countDocuments()]);
      console.log(`[seed] Database now has ${catCount} categories and ${prodCount} products.`);
    }
    console.log('[seed] Done.');
  } catch (error) {
    console.error('[seed] Failed:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

main();
