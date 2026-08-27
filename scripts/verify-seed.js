'use strict';

/**
 * Confirms the playground seed left exact twins, a similar resize, orphans,
 * and referenced media. Does not require strapi-plugin-media-twins.
 * Stop `npm run develop` first.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { compileStrapi, createStrapi } = require('@strapi/core');

const REQUIRED_CAPTIONS = [
  'seed:lighthouse',
  'seed:lighthouse-copy',
  'seed:lighthouse-small',
  'seed:harbor',
  'seed:plaza',
  'seed:cobblestone',
  'seed:unused-sunset',
  'seed:unused-map',
];

function sha256File(absPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
}

function resolveUploadPath(file) {
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  const basename = `${file.hash}${file.ext}`;
  const candidate = path.join(uploadsDir, basename);
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  throw new Error(`Uploaded file missing on disk: ${basename}`);
}

function byCaption(files, caption) {
  return files.find((file) => file.caption === caption);
}

async function morphFileIds(strapi) {
  const hasTable = await strapi.db.connection.schema.hasTable('files_related_mph');
  if (!hasTable) {
    return new Set();
  }
  const rows = await strapi.db.connection('files_related_mph').select('file_id');
  return new Set(rows.map((row) => Number(row.file_id)));
}

function bodyMentionsFile(body, file) {
  const text = JSON.stringify(body || []);
  return Boolean(
    (file.hash && text.includes(file.hash)) || (file.url && text.includes(file.url))
  );
}

async function main() {
  const appContext = await compileStrapi();
  const strapi = await createStrapi(appContext).load();

  try {
    const files = await strapi.db.query('plugin::upload.file').findMany();
    const captions = files.map((file) => file.caption);
    const errors = [];

    for (const caption of REQUIRED_CAPTIONS) {
      if (!captions.includes(caption)) {
        errors.push(`missing Media Library file with caption ${caption}`);
      }
    }

    const lighthouse = byCaption(files, 'seed:lighthouse');
    const lighthouseCopy = byCaption(files, 'seed:lighthouse-copy');
    const lighthouseSmall = byCaption(files, 'seed:lighthouse-small');

    if (lighthouse && lighthouseCopy) {
      const a = sha256File(resolveUploadPath(lighthouse));
      const b = sha256File(resolveUploadPath(lighthouseCopy));
      if (a !== b) {
        errors.push('lighthouse.png and lighthouse-copy.png are not byte-identical');
      }
      if (lighthouse.id === lighthouseCopy.id) {
        errors.push('exact twins must be two Media Library files');
      }
    }

    if (lighthouse && lighthouseSmall) {
      const a = sha256File(resolveUploadPath(lighthouse));
      const b = sha256File(resolveUploadPath(lighthouseSmall));
      if (a === b) {
        errors.push('lighthouse-small.png should be a resized variant, not the same bytes');
      }
      if (!(lighthouseSmall.width < lighthouse.width && lighthouseSmall.height < lighthouse.height)) {
        errors.push('lighthouse-small.png should be smaller than lighthouse.png');
      }
    }

    const relatedIds = await morphFileIds(strapi);
    const articles = await strapi.db.query('api::article.article').findMany({
      populate: { cover: true, gallery: true, body: true },
    });
    const places = await strapi.db.query('api::place.place').findMany({
      populate: { cover: true, gallery: true },
    });

    const article = articles.find((entry) => entry.slug === 'lighthouse-keepers-notes');
    const notes = articles.find((entry) => entry.slug === 'why-this-library-is-messy');
    const place = places.find((entry) => entry.slug === 'old-harbor-square');
    const quiet = places.find((entry) => entry.slug === 'quiet-custom-house');

    if (!article) errors.push('missing article lighthouse-keepers-notes');
    if (!notes) errors.push('missing text article why-this-library-is-messy');
    if (!place) errors.push('missing place old-harbor-square');
    if (!quiet) errors.push('missing text place quiet-custom-house');

    if (article) {
      const coverCaption = article.cover?.caption;
      if (coverCaption !== 'seed:lighthouse') {
        errors.push(`article cover should be seed:lighthouse, got ${coverCaption}`);
      }
      const galleryCaptions = (article.gallery || []).map((file) => file.caption);
      if (!galleryCaptions.includes('seed:harbor') || !galleryCaptions.includes('seed:cobblestone')) {
        errors.push(`article gallery missing harbor/cobblestone: ${galleryCaptions.join(', ')}`);
      }
      if (lighthouse && !relatedIds.has(Number(lighthouse.id))) {
        errors.push('lighthouse is not referenced via a media relation');
      }
      const harbor = byCaption(files, 'seed:harbor');
      if (harbor && !bodyMentionsFile(article.body, harbor)) {
        errors.push('article Blocks body does not mention the harbor image');
      }
    }

    const unusedSunset = byCaption(files, 'seed:unused-sunset');
    const unusedMap = byCaption(files, 'seed:unused-map');
    const bodies = articles.map((entry) => JSON.stringify(entry.body || []));
    for (const orphan of [unusedSunset, unusedMap]) {
      if (!orphan) continue;
      if (relatedIds.has(Number(orphan.id))) {
        errors.push(`${orphan.caption} is still attached to a relation`);
      }
      if (bodies.some((body) => bodyMentionsFile(JSON.parse(body), orphan))) {
        errors.push(`${orphan.caption} is referenced in Blocks`);
      }
    }

    const summary = {
      fileCount: files.length,
      captions,
      exactTwinSha256:
        lighthouse && lighthouseCopy
          ? sha256File(resolveUploadPath(lighthouse))
          : null,
      lighthouseSize: lighthouse ? `${lighthouse.width}x${lighthouse.height}` : null,
      lighthouseSmallSize: lighthouseSmall
        ? `${lighthouseSmall.width}x${lighthouseSmall.height}`
        : null,
      relatedFileIds: [...relatedIds],
    };
    console.log(JSON.stringify(summary, null, 2));

    if (errors.length) {
      throw new Error(`Seed inventory is incomplete:\n- ${errors.join('\n- ')}`);
    }

    console.log('Seed has exact twins, a similar resize, orphans, and referenced media.');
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
