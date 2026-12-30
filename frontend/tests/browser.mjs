/**
 * Walks through the built site in a real browser: photos, video, camera, live camera, accounts, review, deletion, phone width.
 * It creates the first administrator, so the API needs an empty database. See "Test" in the README.
 */
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const SITE = process.env.SITE || 'http://localhost:4173';
const PUBLIC = new URL('../public/', import.meta.url);
const camera = path.join(await mkdtemp(path.join(tmpdir(), 'facesense-')), 'camera.mjpeg');
const admin = 'admin@example.com';
const user = `user${Date.now()}@example.com`;
const password = 'local-test-pass';

let failures = 0;
function check(passed, name) {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}`);
  if (!passed) failures += 1;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: [
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${camera}`,
  ],
});

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 850 }, colorScheme: 'light' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('dialog', (dialog) => dialog.accept());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && /content security policy/i.test(message.text()) && errors.push(message.text()));
  const see = (selector, timeout) => page.waitForSelector(selector, { timeout });
  const nav = (name) => page.click(`nav >> text=${name}`);

  const key = process.env.ADMIN_BOOTSTRAP_KEY;
  const first = await context.request.post(`${SITE}/api/v1/auth/admin-bootstrap`, { data: { email: admin, password, bootstrap_key: key } });
  if (first.status() !== 201) throw new Error(`The first administrator was refused with ${first.status()}. Is the database empty?`);

  // The camera sees one face, left of the middle
  await page.goto(`${SITE}/`);
  const frame = await page.evaluate(async () => {
    const photo = await createImageBitmap(await (await fetch('/demo/portrait.jpg')).blob());
    const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
    const paint = canvas.getContext('2d');
    paint.fillStyle = '#777';
    paint.fillRect(0, 0, 1280, 720);
    paint.drawImage(photo, 60, 60);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  await writeFile(camera, Buffer.concat(Array(5).fill(Buffer.from(frame, 'base64'))));

  // Photos. Leaving the landing page shortens it, and the browser may report that scroll before the page has let go.
  await page.evaluate(() => {
    const main = document.querySelector('main');
    new MutationObserver(() => main.isConnected || dispatchEvent(new Event('scroll'))).observe(document.getElementById('root'), { childList: true, subtree: true });
  });
  await page.click('text=Analyze a photo');
  await see('text=Drop a photo here');
  check(errors.length === 0, 'the landing page can be left while it scrolls');
  await page.setInputFiles('input[type=file]', new URL('multi_face_sample.jpg', PUBLIC).pathname.replace(/^\/(\w:)/, '$1'));
  await see('text=Server response');
  check((await page.locator('.mark').count()) === 2, 'two faces ringed');
  await page.locator('.mark').nth(1).click();
  check((await page.locator('.mark').nth(1).getAttribute('aria-pressed')) === 'true', 'second face selected');
  await page.click('text=Choose another photo');
  await page.setInputFiles('input[type=file]', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nonsense') });
  await see('text=could not be opened');
  check(true, 'broken file explained');
  await page.setInputFiles('input[type=file]', { name: 'logo.png', mimeType: 'image/png', buffer: await readFile(new URL('apple-touch-icon.png', PUBLIC)) });
  await see('text=No face found');
  await page.click('text=Read the whole picture');
  await see('text=Server response');
  check(true, 'photo without a face answered');

  // Advice about the photo
  const dark = await page.evaluate(async () => {
    const photo = await createImageBitmap(await (await fetch('/demo/portrait.jpg')).blob());
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 600 });
    const paint = canvas.getContext('2d');
    paint.filter = 'brightness(0.25)';
    paint.drawImage(photo, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.click('text=Choose another photo');
  await page.setInputFiles('input[type=file]', { name: 'dark.png', mimeType: 'image/png', buffer: Buffer.from(dark, 'base64') });
  await see('text=The face is too dark');
  check((await page.locator('dl > div').count()) === 7, 'a dark photo gets advice and is still read');

  // Video: a face for three seconds, then an empty wall
  const record = () => page.evaluate(async () => {
    const photo = await createImageBitmap(await (await fetch('/demo/portrait.jpg')).blob());
    const canvas = Object.assign(document.createElement('canvas'), { width: 960, height: 720 });
    const paint = canvas.getContext('2d');
    const parts = [];
    const recorder = new MediaRecorder(canvas.captureStream(15), { mimeType: 'video/webm' });
    recorder.ondataavailable = (event) => parts.push(event.data);
    const begun = performance.now();
    const draw = () => {
      paint.fillStyle = `hsl(0 0% ${50 + (performance.now() % 3)}%)`;
      paint.fillRect(0, 0, 960, 720);
      if (performance.now() - begun < 3000) paint.drawImage(photo, 220, 120);
    };
    draw(); // or the recording starts with an empty picture
    const timer = setInterval(draw, 60);
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.stop();
    clearInterval(timer);
    await stopped;
    const film = new Blob(parts, { type: 'video/webm' });
    const player = document.createElement('video');
    const known = new Promise((resolve) => { player.onloadedmetadata = resolve; });
    player.src = URL.createObjectURL(film);
    await known;
    if (player.duration === Infinity) {
      const end = new Promise((resolve) => { player.onseeked = resolve; });
      player.currentTime = 1e9;
      await end;
    }
    const bytes = new Uint8Array(await film.arrayBuffer());
    return { seconds: player.duration, data: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')) };
  });
  // A busy computer can lose most of a recording, so a short one is made again
  let film = await record();
  for (let i = 0; i < 3 && film.seconds < 3.5; i += 1) film = await record();
  const clip = film.data;
  await nav('Video');
  await page.setInputFiles('input[type=file]', { name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('nonsense') });
  await see('text=cannot play that video');
  check(true, 'broken video explained');
  let asked = 0;
  let release;
  const stopPressed = new Promise((resolve) => { release = resolve; });
  await page.route('**/predict/image**', async (route) => {
    asked += 1;
    if (asked === 2) return route.fulfill({ status: 503, json: { detail: 'The server is busy.' } }); // asked again after a pause
    if (asked === 4) return route.fulfill({ status: 500, json: { detail: 'Broken.' } }); // left as a gap
    if (asked === 6) await stopPressed;
    return route.continue();
  });
  await page.setInputFiles('input[type=file]', { name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(clip, 'base64') });
  await see('text=4 of', 40000);
  await page.click('button:text-is("Stop")');
  release();
  await see('text=Read the missing moments');
  check((await page.locator('.cell[data-state=failed]').count()) === 7, 'a failed moment is a gap, and stopping keeps the rest');
  await page.click('text=Read the missing moments');
  await see('text=Over the whole video', 60000);
  const total = (await page.locator('.cell').count()) / 7;
  const read = (await page.locator('.cell[data-state=read]').count()) / 7;
  check(total >= 6 && read >= 3 && read < total, `video timeline knows face from wall (${read} of ${total})`);
  const box = await page.locator('.moments').boundingBox();
  await page.mouse.click(box.x + (box.width * 1.5) / total, box.y + 40);
  await see('.mark');
  const at = await page.locator('main video').evaluate((player) => player.currentTime / player.duration);
  check(Math.abs(at * total - 1.5) < 0.3, 'clicking the timeline moves the player there');
  await page.focus('[aria-label=Moment]');
  await page.keyboard.press('End');
  await see('h2:text-is("No face")');
  check(true, 'keyboard reaches the last moment');
  const [saved] = await Promise.all([page.waitForEvent('download'), page.click('text=Save as CSV')]);
  const table = (await readFile(await saved.path(), 'utf8')).split('\r\n');
  check(saved.suggestedFilename() === 'clip-expressions.csv' && table.length === total + 1, 'video saved as CSV');
  await page.unroute('**/predict/image**');

  // Accounts and corrections
  await page.goto(`${SITE}/history`);
  await page.waitForURL('**/login');
  await page.click('text=Create one');
  await see('button:has-text("Create account")');
  await page.fill('[name=email]', user);
  await page.fill('[name=password]', password);
  await page.click('button:has-text("Create account")');
  await page.waitForURL('**/history');
  await see('text=Nothing here yet');
  check(true, 'registering signs in and returns');
  await page.goto(`${SITE}/analyze?sample`);
  await page.click('fieldset button:text-is("sad")');
  await page.route('**/api/v1/feedback', (route) => route.fulfill({ status: 503, json: { detail: 'The database is not responding.' } }));
  await page.click('text=Save label');
  await see('text=The database is not responding');
  check((await page.locator('text=Saved as').count()) === 0, 'a failed save is not called saved');
  await page.unroute('**/api/v1/feedback');
  await page.click('text=Save label');
  await see('text=Saved as sad');
  await nav('History');
  await see('main li img');
  check((await page.locator('main li').count()) === 1, 'history shows the label with its picture');
  await page.goto(`${SITE}/admin`);
  await see('text=Administrators only');
  check(true, 'review closed to users');

  // Live camera
  await page.goto(`${SITE}/analyze`);
  await page.click('main >> text=Live camera');
  await see('.mark');
  await page.waitForTimeout(500);
  const ring = await page.locator('.mark').boundingBox();
  const video = await page.locator('video').boundingBox();
  check((ring.x + ring.width / 2 - video.x) / video.width > 0.5, 'live ring follows the mirrored picture');
  await page.route('**/predict/image**', (route) => route.abort());
  await see('text=did not answer');
  await page.unroute('**/predict/image**');
  await see('.mark');
  check(true, 'live camera recovers when the server returns');
  await page.click('text=Take Snapshot');
  await page.click(`fieldset button:text-is("can't tell")`);
  await page.click('text=Save label');
  await see("text=Saved as can't tell");
  check(true, 'snapshot labelled');
  await page.click('main >> text=Take a photo');
  await page.click('button:text-is("Take photo")');
  await see('text=Server response');
  check(true, 'camera photo read');

  // Review
  await nav('Account');
  await page.click('text=Sign out');
  await page.waitForURL('**/login');
  await page.fill('[name=email]', admin);
  await page.fill('[name=password]', 'wrong-password');
  await page.click('button:has-text("Sign in")');
  await see('text=Incorrect email or password');
  check(true, 'wrong password explained');
  await page.fill('[name=password]', password);
  await page.click('button:has-text("Sign in")');
  await nav('Review');
  await see('main li img');
  check((await page.locator('main li').count()) === 2, 'review lists both labels');
  await page.locator('main li', { hasText: 'Corrected to sad' }).locator('button:text-is("Approve")').click();
  await page.waitForFunction(() => document.querySelectorAll('main li').length === 1);
  await page.selectOption('select >> nth=0', 'approved');
  await see('text=Approved as sad');
  check(true, 'approved label kept');
  await page.route('**/auth/me', (route) => route.abort());
  await page.goto(`${SITE}/history`);
  await see('text=did not answer');
  await page.unroute('**/auth/me');
  await page.click('button:text-is("Try again")');
  await see('h1:has-text("Your labels")');
  check(true, 'sign-in survives a sleeping server');
  await page.goto(`${SITE}/settings`);
  await page.fill('[name=password]', password);
  await page.click('text=Delete my account');
  await see('text=only administrator');
  check(true, 'the only administrator cannot leave');
  await page.click('button:text-is("dark")');
  check(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme');

  // Phone width
  await page.setViewportSize({ width: 375, height: 812 });
  for (const url of ['/', '/analyze?sample', '/video', '/history', '/insights', '/admin', '/settings']) {
    await page.goto(SITE + url);
    await page.waitForTimeout(url.includes('sample') ? 2000 : 700);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll on a phone: ${url}`);
  }

  // Deletion
  await page.click('text=Sign out');
  await page.waitForURL('**/login');
  await page.fill('[name=email]', user);
  await page.fill('[name=password]', password);
  await page.click('button:has-text("Sign in")');
  await see('button:text-is("Sign out")'); // back on the page that was open
  await page.goto(`${SITE}/history`);
  await see('main li img');
  await page.locator('main li button').first().click();
  await page.waitForFunction(() => document.querySelectorAll('main li').length === 1);
  await page.reload();
  await see('main li img');
  check((await page.locator('main li').count()) === 1, 'a deleted label stays deleted');
  await page.goto(`${SITE}/settings`);
  await page.fill('[name=password]', 'wrong-password');
  await page.click('text=Delete my account');
  await see('text=That password is not right');
  await page.fill('[name=password]', password);
  await page.click('text=Delete my account');
  await page.waitForURL('**/login');
  const gone = await context.request.post(`${SITE}/api/v1/auth/login`, { form: { username: user, password } });
  check(gone.status() === 400, 'a deleted account cannot sign in');

  check(errors.length === 0, `no script or security policy errors ${errors.join(' | ')}`);
} catch (problem) {
  failures += 1;
  console.log('STOPPED', problem.message);
  const open = browser.contexts()[0]?.pages()[0];
  if (open) console.log(`The page at ${open.url()} says:\n${await open.innerText('body')}`);
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
