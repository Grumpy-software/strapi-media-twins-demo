import path from 'path';

import type { Core } from '@strapi/strapi';

type SeedLib = {
  ensureAdmin: (strapi: Core.Strapi) => Promise<void>;
  seedPlayground: (strapi: Core.Strapi) => Promise<void>;
};

function loadSeedLib(): SeedLib {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(path.join(process.cwd(), 'scripts', 'playground-seed.cjs')) as SeedLib;
}

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const { ensureAdmin, seedPlayground } = loadSeedLib();
    await ensureAdmin(strapi);

    if (process.env.SEED_ON_BOOTSTRAP === 'true') {
      await seedPlayground(strapi);
    }
  },
};
