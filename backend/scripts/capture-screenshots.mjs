import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient, UserRole } from '@prisma/client';
import { chromium } from '@playwright/test';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');
const screenshotsDir = path.resolve(rootDir, 'docs/screenshots');

dotenv.config({ path: path.resolve(rootDir, '.env') });

const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  'postgresql://eventsphere:eventsphere_dev_password@localhost:5433/eventsphere_test?schema=public';

if (!testDbUrl.includes('test')) {
  throw new Error(`Refusing to capture screenshots against non-test DB: ${testDbUrl}`);
}

const port = 5058;
process.env.NODE_ENV = 'test';
process.env.PORT = String(port);
process.env.DATABASE_URL = testDbUrl;
process.env.DIRECT_URL = testDbUrl;
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'screenshot_capture_secret_key_at_least_32_characters';

const prisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });

function futureDate(daysAhead, hourUtc = 10) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  d.setUTCHours(hourUtc, 30, 0, 0);
  return d;
}

async function seedRealisticDemoData() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
  );

  const userHash = await bcrypt.hash('DemoUser@123', 10);
  const adminHash = await bcrypt.hash('DemoAdmin@123', 10);

  await prisma.user.createMany({
    data: [
      {
        name: 'Aarav Mehta',
        email: 'aarav@eventsphere.local',
        passwordHash: userHash,
        role: UserRole.USER,
      },
      {
        name: 'Priya Nair',
        email: 'admin@eventsphere.local',
        passwordHash: adminHash,
        role: UserRole.ADMIN,
      },
    ],
  });

  await prisma.event.createMany({
    data: [
      {
        eventCode: 'EVT-CES-2026',
        name: 'Cloud Engineering Summit',
        description:
          'Deep dives into distributed systems, Kubernetes reliability, and cloud-native platform engineering.',
        venue: 'BIEC, Bengaluru',
        category: 'Technology',
        dateTime: futureDate(14, 4),
        ticketPrice: '2499.00',
        totalSeats: 300,
        seatsAvailable: 142,
        imageUrl: '/images/events/cloud-engineering-summit.webp',
      },
      {
        eventCode: 'EVT-JSD-2026',
        name: 'JavaScript Developers Conference',
        description: 'TypeScript 5+, React concurrent rendering, and full-stack testing.',
        venue: 'Nehru Centre, Mumbai',
        category: 'Conference',
        dateTime: futureDate(21, 4),
        ticketPrice: '1799.00',
        totalSeats: 250,
        seatsAvailable: 88,
        imageUrl: '/images/events/javascript-developers-conference.webp',
      },
      {
        eventCode: 'EVT-SFM-2026',
        name: 'Startup Founders Meetup',
        description: 'Fireside chats with SaaS founders and product-market fit clinics.',
        venue: 'T-Hub Phase 2, Hyderabad',
        category: 'Conference',
        dateTime: futureDate(9, 12),
        ticketPrice: '799.00',
        totalSeats: 120,
        seatsAvailable: 14,
        imageUrl: '/images/events/startup-founders-meetup.webp',
      },
      {
        eventCode: 'EVT-LMF-2026',
        name: 'Live Music Festival',
        description: 'Open-air evening celebrating indie rock and fusion headliners.',
        venue: 'JLN Stadium Grounds, New Delhi',
        category: 'Music',
        dateTime: futureDate(18, 13),
        ticketPrice: '1499.00',
        totalSeats: 500,
        seatsAvailable: 215,
        imageUrl: '/images/events/live-music-festival.webp',
      },
      {
        eventCode: 'EVT-AIML-2026',
        name: 'AI and Machine Learning Workshop',
        description: 'Hands-on workshop on retrieval pipelines and production ML evaluation.',
        venue: 'IIT Madras Research Park, Chennai',
        category: 'Workshops',
        dateTime: futureDate(11, 5),
        ticketPrice: '2999.00',
        totalSeats: 80,
        seatsAvailable: 9,
        imageUrl: '/images/events/ai-machine-learning-workshop.webp',
      },
      {
        eventCode: 'EVT-NFC-2026',
        name: 'National Football Championship',
        description: 'High-stakes semifinal clash featuring premier club squads.',
        venue: 'Salt Lake Stadium, Kolkata',
        category: 'Sports',
        dateTime: futureDate(25, 13),
        ticketPrice: '999.00',
        totalSeats: 600,
        seatsAvailable: 0,
        imageUrl: '/images/events/national-football-championship.webp',
      },
      {
        eventCode: 'EVT-TPA-2026',
        name: 'Theatre and Performing Arts Evening',
        description: 'Contemporary stage drama and classical movement.',
        venue: 'Prithvi Theatre, Mumbai',
        category: 'Theatre',
        dateTime: futureDate(16, 14),
        ticketPrice: '650.00',
        totalSeats: 180,
        seatsAvailable: 64,
        imageUrl: '/images/events/theatre-performing-arts.webp',
      },
      {
        eventCode: 'EVT-DOB-2026',
        name: 'DevOps Automation Bootcamp',
        description: 'Practical lab on GitHub Actions, multi-stage Docker, and CI/CD.',
        venue: 'Magarpatta Cybercity, Pune',
        category: 'Workshops',
        dateTime: futureDate(28, 4),
        ticketPrice: '1999.00',
        totalSeats: 100,
        seatsAvailable: 47,
        imageUrl: '/images/events/devops-automation-bootcamp.webp',
      },
      {
        eventCode: 'EVT-DIE-2026',
        name: 'Design and Innovation Expo',
        description: 'Interactive showcase of product design systems and accessibility.',
        venue: 'World Trade Center, Bengaluru',
        category: 'Conference',
        dateTime: futureDate(33, 5),
        ticketPrice: '1299.00',
        totalSeats: 220,
        seatsAvailable: 175,
        imageUrl: '/images/events/design-innovation-expo.webp',
      },
      {
        eventCode: 'EVT-CSC-2026',
        name: 'Cybersecurity Conference',
        description:
          'Zero-trust architecture, AppSec threat modeling, and cloud incident response.',
        venue: 'JW Marriott Convention Centre, Pune',
        category: 'Technology',
        dateTime: futureDate(38, 4),
        ticketPrice: '2199.00',
        totalSeats: 160,
        seatsAvailable: 92,
        imageUrl: '/images/events/cybersecurity-conference.webp',
      },
      {
        eventCode: 'EVT-TCF-2026',
        name: 'Technology Career Fair',
        description:
          'Meet engineering teams, hiring managers, and developer advocates across India.',
        venue: 'HITEX Exhibition Center, Hyderabad',
        category: 'Conference',
        dateTime: futureDate(42, 4),
        ticketPrice: '0.00',
        totalSeats: 800,
        seatsAvailable: 340,
        imageUrl: '/images/events/technology-career-fair.webp',
      },
      {
        eventCode: 'EVT-DPW-2026',
        name: 'Digital Photography Workshop',
        description:
          'Composition, street lighting, and RAW post-processing for visual storytellers.',
        venue: 'India Habitat Centre, New Delhi',
        category: 'Workshops',
        dateTime: futureDate(45, 9),
        ticketPrice: '1199.00',
        totalSeats: 40,
        seatsAvailable: 0,
        imageUrl: '/images/events/digital-photography-workshop.webp',
      },
    ],
  });
}

async function clearToasts(page) {
  await page.addStyleTag({
    content: '[data-sonner-toaster] { opacity: 0 !important; pointer-events: none !important; }',
  });
  await page.waitForTimeout(150);
  const allLoaded = await page
    .locator('img')
    .evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0));
  if (!allLoaded) {
    throw new Error('One or more event photographs failed to load on the page');
  }
}

async function main() {
  fs.mkdirSync(screenshotsDir, { recursive: true });
  await seedRealisticDemoData();

  const { createApp } = await import(`file://${path.resolve(backendDir, 'dist/app.js')}`);
  const { checkDatabaseReadiness } = await import(
    `file://${path.resolve(backendDir, 'dist/config/prisma.js')}`
  );

  const app = createApp({
    checkDatabaseReadiness,
    serveStatic: true,
    frontendDistDir: path.resolve(rootDir, 'frontend/dist'),
  });

  const server = app.listen(port, '127.0.0.1');
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await context.newPage();

    // 1. Login
    await page.goto(`${baseUrl}/login`);
    await page.waitForSelector('h1');
    await page.screenshot({ path: path.join(screenshotsDir, '01-login.png'), fullPage: true });

    // 2. Register
    await page.goto(`${baseUrl}/register`);
    await page.waitForSelector('h1');
    await page.screenshot({ path: path.join(screenshotsDir, '02-register.png'), fullPage: true });

    // Sign in as Demo User
    await page.goto(`${baseUrl}/login`);
    await page.getByLabel(/email address/i).fill('aarav@eventsphere.local');
    await page.getByLabel(/^password$/i).fill('DemoUser@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.getByText('Cloud Engineering Summit').waitFor();

    // 3. Events dashboard
    await clearToasts(page);
    await page.screenshot({
      path: path.join(screenshotsDir, '03-events-dashboard.png'),
      fullPage: true,
    });

    // 4. Search and filters
    await page.getByRole('button', { name: /filters/i }).click();
    await page.getByLabel(/search events by name/i).fill('Summit');
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(screenshotsDir, '04-search-and-filters.png'),
      fullPage: false,
    });
    await page.getByRole('button', { name: /clear/i }).click();
    await page.getByText('Live Music Festival').waitFor();

    // 5. Booking dialog
    const musicCard = page.locator('article', { hasText: 'Live Music Festival' });
    await musicCard.getByRole('button', { name: /book tickets/i }).click();
    await page.getByRole('button', { name: /increase ticket quantity/i }).click();
    await page.screenshot({ path: path.join(screenshotsDir, '05-booking-dialog.png') });

    // 6. Successful booking
    await page.getByRole('button', { name: /confirm booking/i }).click();
    await page.getByText(/seats reserved successfully/i).waitFor();
    await page.screenshot({ path: path.join(screenshotsDir, '06-booking-success.png') });
    await page.getByRole('button', { name: /^done$/i }).click();

    // 7. My Bookings
    await page.getByRole('link', { name: /my bookings/i }).click();
    await page.getByText('Live Music Festival').waitFor();
    await page.screenshot({
      path: path.join(screenshotsDir, '07-my-bookings.png'),
      fullPage: true,
    });

    // Logout & sign in as Admin
    await page.getByRole('button', { name: /logout/i }).click();
    await page.getByLabel(/email address/i).fill('admin@eventsphere.local');
    await page.getByLabel(/^password$/i).fill('DemoAdmin@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.getByRole('heading', { name: /admin overview/i }).waitFor();

    // 8. Admin dashboard
    await clearToasts(page);
    await page.screenshot({
      path: path.join(screenshotsDir, '08-admin-dashboard.png'),
      fullPage: true,
    });

    // 9. Event creation
    await page
      .getByRole('link', { name: /create event/i })
      .first()
      .click();
    await page.getByRole('heading', { name: /create event/i }).waitFor();
    await page.screenshot({
      path: path.join(screenshotsDir, '09-admin-create-event.png'),
      fullPage: true,
    });

    // 10. Event management
    await page.getByRole('link', { name: 'Manage Events', exact: true }).click();
    await page.getByText('EVT-CES-2026').waitFor();
    await clearToasts(page);
    await page.screenshot({
      path: path.join(screenshotsDir, '10-admin-manage-events.png'),
      fullPage: true,
    });

    // 11. Mobile responsive view
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto(`${baseUrl}/login`);
    await mobilePage.getByLabel(/email address/i).fill('aarav@eventsphere.local');
    await mobilePage.getByLabel(/^password$/i).fill('DemoUser@123');
    await mobilePage.getByRole('button', { name: /sign in/i }).click();
    await mobilePage.getByText('Cloud Engineering Summit').waitFor();
    await clearToasts(mobilePage);
    await mobilePage.screenshot({
      path: path.join(screenshotsDir, '11-mobile-responsive.png'),
      fullPage: false,
    });

    console.log(`Captured 11 screenshots in ${screenshotsDir}`);
  } finally {
    await browser.close();
    server.close();
    await prisma.$disconnect();
  }
}

main().catch(async (err) => {
  console.error('Screenshot capture failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});
