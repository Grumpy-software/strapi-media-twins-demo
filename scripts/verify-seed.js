'use strict';

/**
 * Loads Strapi and asks Media Twins to scan the seeded library.
 * Stop `npm run develop` first.
 */

const { compileStrapi, createStrapi } = require('@strapi/core');

function captionsIn(files, ids) {
  const wanted = new Set(ids);
  return files.filter((file) => wanted.has(file.id)).map((file) => file.caption);
}

async function main() {
  const appContext = await compileStrapi();
  const strapi = await createStrapi(appContext).load();

  try {
    const plugin = strapi.plugin('media-twins');
    if (!plugin) {
      throw new Error('Plugin media-twins is not loaded');
    }

    const result = await plugin.service('twins').scan({
      types: ['exact', 'similar', 'unused'],
      deep: true,
    });

    const files = result.files || [];
    const exactCaptions = result.exact.flatMap((group) => captionsIn(files, group.fileIds));
    const similarCaptions = result.similar.flatMap((group) => captionsIn(files, group.fileIds));
    const unusedCaptions = captionsIn(files, result.unused.fileIds);

    console.log(JSON.stringify({
      plugin: 'media-twins',
      threshold: result.config.similarityThreshold,
      stats: result.stats,
      exactCaptions,
      similarCaptions,
      unusedCaptions,
    }, null, 2));

    const errors = [];
    if (result.config.similarityThreshold !== 10) {
      errors.push(`expected similarityThreshold 10, got ${result.config.similarityThreshold}`);
    }
    if (result.stats.exactGroupCount < 1) {
      errors.push('expected at least one exact-duplicate group');
    }
    if (!exactCaptions.includes('seed:lighthouse') || !exactCaptions.includes('seed:lighthouse-copy')) {
      errors.push(`exact group missing lighthouse twins: ${exactCaptions.join(', ')}`);
    }
    if (result.stats.similarGroupCount < 1) {
      errors.push('expected at least one similar-image group');
    }
    if (!similarCaptions.includes('seed:lighthouse-small')) {
      errors.push(`similar group missing lighthouse-small: ${similarCaptions.join(', ')}`);
    }
    if (!unusedCaptions.includes('seed:unused-sunset') || !unusedCaptions.includes('seed:unused-map')) {
      errors.push(`orphans missing: ${unusedCaptions.join(', ')}`);
    }
    if (unusedCaptions.includes('seed:lighthouse') || unusedCaptions.includes('seed:plaza') || unusedCaptions.includes('seed:harbor')) {
      errors.push(`used photo marked unused: ${unusedCaptions.join(', ')}`);
    }

    if (errors.length) {
      throw new Error(`Media Twins scan did not match seed expectations:\n- ${errors.join('\n- ')}`);
    }

    console.log('Media Twins scan matches the seed (exact twins, similar, orphans, used).');
  } finally {
    await strapi.destroy();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
