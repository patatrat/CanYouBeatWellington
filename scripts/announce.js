/**
 * Send a one-off post to the bot's fediverse followers (and Bluesky, through
 * the bridge). Run by the GitHub Actions "announce" workflow.
 *
 * Goes out through postToFollowers(), the same code as the daily post, so
 * failed deliveries are queued and retried by the crons.
 *
 * Env:
 *   NOTE_CONTENT   the message. \n for a line break, \n\n for a paragraph.
 *   IMAGE_PATH     optional image in public/, e.g. /announce/name.png. It must
 *                  already be live: other servers fetch it when the post lands.
 *   IMAGE_ALT      its alt text (required with an image).
 *   SEND           "true" to post. Anything else only prints the post.
 *
 * Preview locally (needs no keys):
 *   NOTE_CONTENT="..." npx jiti scripts/announce.js
 *
 * Runs with jiti, not plain node: the app's TypeScript files import each
 * other without extensions, which node alone can't resolve.
 */

import { announcementHashtags, announcementHtml, announcementImage } from '../src/lib/announcement';

async function main() {
  const text = (process.env.NOTE_CONTENT ?? '').replace(/\\n/g, '\n').trim();
  if (!text) throw new Error('Missing NOTE_CONTENT');

  const html = announcementHtml(text);
  const hashtags = announcementHashtags(text);
  const image = process.env.IMAGE_PATH
    ? announcementImage(process.env.IMAGE_PATH, process.env.IMAGE_ALT ?? '')
    : undefined;

  console.log(`${text}\n\n--- ${[...text].length} characters (Bluesky's limit is 300)`);
  console.log(`HTML: ${html}`);
  console.log(`Hashtags: ${hashtags.join(', ') || 'none'}`);
  if (image) console.log(`Image: ${image.url}\nAlt text: ${image.name}`);

  if (image) {
    const res = await fetch(image.url, { method: 'HEAD' });
    if (!res.ok || res.headers.get('content-type') !== image.mediaType) {
      throw new Error(`Image isn't live yet: HTTP ${res.status} (${res.headers.get('content-type')})`);
    }
    console.log('Image is live.');
  }

  if (process.env.SEND !== 'true') {
    console.log('\nPreview only. Nothing was sent.');
    return;
  }

  // Loaded only when sending, so a preview needs no keys.
  const { postToFollowers } = await import('../src/lib/ap-posting');
  const id = `announce-${Date.now()}`;
  const result = await postToFollowers(html, id, hashtags, image);
  console.log(`\nhttps://canyoubeatwellington.nz/notes/${id}`);
  console.log(JSON.stringify(result, null, 2));
  if (!result.posted) throw new Error(`Not posted: ${result.reason}`);
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
});
