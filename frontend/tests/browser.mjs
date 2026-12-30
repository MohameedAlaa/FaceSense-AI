/**
 * Walks through the built site in a real browser: photos, camera, live camera, accounts, review, deletion, phone width.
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
  const see = (selector) => page.waitForSelector(selector);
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

  // Photos
  await page.click('text=Analyze a photo');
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
  for (const url of ['/', '/analyze?sample', '/history', '/insights', '/admin', '/settings']) {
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
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
