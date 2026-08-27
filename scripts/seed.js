'use strict';

/**
 * Idempotent playground seed.
 * Stop `npm run develop` first (this boots its own Strapi instance).
 *
 *   npm run seed
 *
 * Re-running skips files and entries that already exist (matched by caption / slug).
 */

const { compileStrapi, createStrapi } = require('@strapi/core');
const { seedPlayground } = require('./playground-seed.cjs');

async function main() {
  const appContext = await compileStrapi();
  const strapi = await createStrapi(appContext).load();

  try {
    // Admin is created in bootstrap (src/index.ts) when the app loads.
    await seedPlayground(strapi);
  } finally {
    await strapi.destroy();
  }
}

main()
  .then(() => {
    console.log('Seed finished.');
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
