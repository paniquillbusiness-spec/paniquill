import 'dotenv/config';
import { join } from 'path';
import { DataSource } from 'typeorm';

/** Used only by the migration commands (npm run migration:run / migration:generate). The running app has its own copy of these settings in app.module.ts. */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  // The files that contain database tables (only these are loaded, so no part of the app starts).
  entities: [
    'plans/plans', 'users/user.entity', 'orders/order.entity', 'booking/booking.entities', 'hub/hub.entities', 'cms/blog-post.entity',
    'cms/therapist.entity', 'settings/settings', 'contact/contact-message.entity', 'products/product.entity', 'companion/companion.entities', 'newsletter/newsletter',
    'reviews/reviews', 'careers/careers', 'admin/staff',
  ].map((f) => join(__dirname, `${f}.js`)),
  migrations: [join(__dirname, 'migrations', '*.js')],
});
