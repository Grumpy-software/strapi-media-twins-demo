'use strict';

const fs = require('fs');
const path = require('path');

const IMAGES_DIR = path.join(__dirname, '..', 'seed', 'images');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminDemo1';
const ADMIN_FIRSTNAME = process.env.ADMIN_FIRSTNAME || 'Demo';
const ADMIN_LASTNAME = process.env.ADMIN_LASTNAME || 'Admin';

const FILE_SPECS = [
  {
    key: 'lighthouse',
    filename: 'lighthouse.png',
    alt: 'Lighthouse on a rocky coast',
    caption: 'seed:lighthouse',
  },
  {
    key: 'lighthouseCopy',
    filename: 'lighthouse-copy.png',
    alt: 'Exact duplicate of the lighthouse photo',
    caption: 'seed:lighthouse-copy',
  },
  {
    key: 'lighthouseSmall',
    filename: 'lighthouse-small.png',
    alt: 'Lighthouse photo resized (visually similar)',
    caption: 'seed:lighthouse-small',
  },
  {
    key: 'harbor',
    filename: 'harbor.png',
    alt: 'Small boats in a harbor',
    caption: 'seed:harbor',
  },
  {
    key: 'plaza',
    filename: 'plaza.png',
    alt: 'Sunlit plaza and terracotta facades',
    caption: 'seed:plaza',
  },
  {
    key: 'cobblestone',
    filename: 'cobblestone.png',
    alt: 'Worn cobblestone street',
    caption: 'seed:cobblestone',
  },
  {
    key: 'unusedSunset',
    filename: 'unused-sunset.png',
    alt: 'Sunset over water (orphan — unused)',
    caption: 'seed:unused-sunset',
  },
  {
    key: 'unusedMap',
    filename: 'unused-map.png',
    alt: 'Simple map graphic (orphan — unused)',
    caption: 'seed:unused-map',
  },
];

function mimeFor(filename) {
  if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  return 'image/png';
}

async function findFileByCaption(strapi, caption) {
  return strapi.db.query('plugin::upload.file').findOne({
    where: { caption },
  });
}

async function uploadSeedFile(strapi, spec) {
  const existing = await findFileByCaption(strapi, spec.caption);
  if (existing) {
    console.log(`  skip upload ${spec.filename} (already in Media Library, id=${existing.id})`);
    return existing;
  }

  const filepath = path.join(IMAGES_DIR, spec.filename);
  if (!fs.existsSync(filepath)) {
    throw new Error(`Missing seed image: ${filepath}. Run: node scripts/generate-seed-images.cjs`);
  }

  const stat = fs.statSync(filepath);
  const uploaded = await strapi.plugin('upload').service('upload').upload({
    data: {
      fileInfo: {
        name: spec.filename,
        alternativeText: spec.alt,
        caption: spec.caption,
      },
    },
    files: {
      filepath,
      originalFilename: spec.filename,
      mimetype: mimeFor(spec.filename),
      size: stat.size,
    },
  });

  const file = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  if (!file) {
    throw new Error(`Upload API returned no file for ${spec.filename}`);
  }
  console.log(`  uploaded ${spec.filename} -> id=${file.id} hash=${file.hash}`);
  return file;
}

function paragraph(text) {
  return {
    type: 'paragraph',
    children: [{ type: 'text', text }],
  };
}

function imageBlock(file) {
  return {
    type: 'image',
    image: {
      id: file.id,
      documentId: file.documentId,
      name: file.name,
      alternativeText: file.alternativeText,
      caption: file.caption,
      width: file.width,
      height: file.height,
      formats: file.formats,
      hash: file.hash,
      ext: file.ext,
      mime: file.mime,
      size: file.size,
      url: file.url,
      previewUrl: file.previewUrl,
      provider: file.provider,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
    },
    children: [{ type: 'text', text: '' }],
  };
}

async function findBySlug(strapi, uid, slug) {
  return strapi.db.query(uid).findOne({
    where: { slug },
  });
}

async function createPublished(strapi, uid, data) {
  if (strapi.documents) {
    return strapi.documents(uid).create({
      data,
      status: 'published',
    });
  }
  return strapi.entityService.create(uid, {
    data: {
      ...data,
      publishedAt: new Date(),
    },
  });
}

async function ensureAdmin(strapi) {
  const exists = await strapi.admin.services.user.exists({ email: ADMIN_EMAIL });
  if (exists) {
    console.log(`Admin already exists: ${ADMIN_EMAIL}`);
    return;
  }

  const superAdminRole = await strapi.admin.services.role.getSuperAdmin();
  if (!superAdminRole) {
    throw new Error('Super admin role is missing');
  }

  await strapi.admin.services.user.create({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    firstname: ADMIN_FIRSTNAME,
    lastname: ADMIN_LASTNAME,
    isActive: true,
    roles: [superAdminRole.id],
    registrationToken: null,
  });

  console.log(`Created admin ${ADMIN_EMAIL} (password from ADMIN_PASSWORD or default AdminDemo1)`);
}

async function seedPlayground(strapi) {
  for (const spec of FILE_SPECS) {
    const imagePath = path.join(IMAGES_DIR, spec.filename);
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Missing ${spec.filename}. Run: node scripts/generate-seed-images.cjs`);
    }
  }

  console.log('Uploading seed photos via the upload API…');
  const files = {};
  for (const spec of FILE_SPECS) {
    files[spec.key] = await uploadSeedFile(strapi, spec);
  }

  const articleSlug = 'lighthouse-keepers-notes';
  const existingArticle = await findBySlug(strapi, 'api::article.article', articleSlug);
  if (existingArticle) {
    console.log(`  skip article ${articleSlug} (id=${existingArticle.id})`);
  } else {
    await createPublished(strapi, 'api::article.article', {
      title: "Lighthouse keeper's notes",
      slug: articleSlug,
      excerpt:
        'A short demo article that uses a cover, a gallery, and one image inside a Blocks field.',
      cover: files.lighthouse.id,
      gallery: [files.harbor.id, files.cobblestone.id],
      body: [
        paragraph(
          'This playground article exists so Media Twins can see used media, exact twins, similar photos, and orphans.'
        ),
        paragraph('The photo below is referenced inside this Blocks field (url + hash).'),
        imageBlock(files.harbor),
        paragraph('The unused sunset and map files stay in the Media Library and are referenced nowhere.'),
      ],
    });
    console.log(`  created article ${articleSlug}`);
  }

  const notesSlug = 'why-this-library-is-messy';
  const existingNotes = await findBySlug(strapi, 'api::article.article', notesSlug);
  if (existingNotes) {
    console.log(`  skip article ${notesSlug} (id=${existingNotes.id})`);
  } else {
    await createPublished(strapi, 'api::article.article', {
      title: 'Why this library is messy',
      slug: notesSlug,
      excerpt:
        'Text-only entry so the admin is not empty. No media on purpose — twins and orphans live on the other entries.',
      body: [
        paragraph(
          'Someone uploaded the lighthouse twice (same bytes, two Media Library files). Someone else saved a smaller resize. Two photos were never attached to anything.'
        ),
        paragraph('Open Media Twins in the sidebar, click Scan, and you should see all three tabs populated.'),
      ],
    });
    console.log(`  created article ${notesSlug}`);
  }

  const placeSlug = 'old-harbor-square';
  const existingPlace = await findBySlug(strapi, 'api::place.place', placeSlug);
  if (existingPlace) {
    console.log(`  skip place ${placeSlug} (id=${existingPlace.id})`);
  } else {
    await createPublished(strapi, 'api::place.place', {
      name: 'Old Harbor Square',
      slug: placeSlug,
      summary: 'A demo place with a cover and gallery so Media Twins can follow morph relations.',
      cover: files.plaza.id,
      gallery: [files.harbor.id, files.cobblestone.id],
    });
    console.log(`  created place ${placeSlug}`);
  }

  const quietSlug = 'quiet-custom-house';
  const existingQuiet = await findBySlug(strapi, 'api::place.place', quietSlug);
  if (existingQuiet) {
    console.log(`  skip place ${quietSlug} (id=${existingQuiet.id})`);
  } else {
    await createPublished(strapi, 'api::place.place', {
      name: 'Quiet Custom House',
      slug: quietSlug,
      summary: 'A second text-heavy place. No photos attached.',
    });
    console.log(`  created place ${quietSlug}`);
  }

  console.log('');
  console.log('Seed summary (what Media Twins should find):');
  console.log('  Exact twins: lighthouse.png and lighthouse-copy.png (same bytes)');
  console.log('  Similar: lighthouse.png and lighthouse-small.png (same picture, resized)');
  console.log('  Orphans: unused-sunset.png, unused-map.png (in the library, referenced nowhere)');
  console.log('  Used: lighthouse (article cover), harbor + cobblestone (galleries + Blocks), plaza (place cover)');
}

module.exports = {
  ensureAdmin,
  seedPlayground,
  ADMIN_EMAIL,
};
