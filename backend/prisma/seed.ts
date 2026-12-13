import path from 'path';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { normalizeEmail, normalizeEventCode } from '../src/utils/normalization';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

const prisma = new PrismaClient();

function futureDate(daysAhead: number, hourUtc = 13, minuteUtc = 30): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  d.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return d;
}

interface DemoEventSeed {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  daysAhead: number;
  hourUtc: number;
  ticketPrice: string;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl: string;
}

const DEMO_EVENTS: DemoEventSeed[] = [
  {
    eventCode: 'EVT-CES-2026',
    name: 'Cloud Engineering Summit',
    description:
      'Deep dives into distributed systems, Kubernetes reliability, observability, and cloud-native platform engineering with principal architects.',
    venue: 'Bengaluru International Exhibition Centre, Bengaluru',
    category: 'Technology',
    daysAhead: 14,
    hourUtc: 4,
    ticketPrice: '2499.00',
    totalSeats: 300,
    seatsAvailable: 142,
    imageUrl: '/images/events/cloud-engineering-summit.webp',
  },
  {
    eventCode: 'EVT-JSD-2026',
    name: 'JavaScript Developers Conference',
    description:
      'Two tracks covering TypeScript 5+, React concurrent rendering, Node.js performance tuning, and full-stack testing practices.',
    venue: 'Nehru Centre Auditorium, Mumbai',
    category: 'Conference',
    daysAhead: 21,
    hourUtc: 4,
    ticketPrice: '1799.00',
    totalSeats: 250,
    seatsAvailable: 88,
    imageUrl: '/images/events/javascript-developers-conference.webp',
  },
  {
    eventCode: 'EVT-SFM-2026',
    name: 'Startup Founders Meetup',
    description:
      'Candid fireside chats with early-stage SaaS founders, product-market fit clinics, and curated investor networking.',
    venue: 'T-Hub Phase 2, Hyderabad',
    category: 'Conference',
    daysAhead: 9,
    hourUtc: 12,
    ticketPrice: '799.00',
    totalSeats: 120,
    seatsAvailable: 14,
    imageUrl: '/images/events/startup-founders-meetup.webp',
  },
  {
    eventCode: 'EVT-LMF-2026',
    name: 'Live Music Festival',
    description:
      'An open-air evening celebrating indie rock, fusion ensembles, and acoustic headliners under city lights.',
    venue: 'Jawaharlal Nehru Stadium Grounds, New Delhi',
    category: 'Music',
    daysAhead: 18,
    hourUtc: 13,
    ticketPrice: '1499.00',
    totalSeats: 500,
    seatsAvailable: 215,
    imageUrl: '/images/events/live-music-festival.webp',
  },
  {
    eventCode: 'EVT-AIML-2026',
    name: 'AI and Machine Learning Workshop',
    description:
      'Hands-on engineering workshop covering retrieval pipelines, evaluation harnesses, and production ML deployment.',
    venue: 'IIT Madras Research Park, Chennai',
    category: 'Workshops',
    daysAhead: 11,
    hourUtc: 5,
    ticketPrice: '2999.00',
    totalSeats: 80,
    seatsAvailable: 9,
    imageUrl: '/images/events/ai-machine-learning-workshop.webp',
  },
  {
    eventCode: 'EVT-NFC-2026',
    name: 'National Football Championship',
    description:
      'High-stakes semifinal clash featuring premier club squads, stadium fan zones, and live halftime showcases.',
    venue: 'Salt Lake Stadium, Kolkata',
    category: 'Sports',
    daysAhead: 25,
    hourUtc: 13,
    ticketPrice: '999.00',
    totalSeats: 600,
    seatsAvailable: 0,
    imageUrl: '/images/events/national-football-championship.webp',
  },
  {
    eventCode: 'EVT-TPA-2026',
    name: 'Theatre and Performing Arts Evening',
    description:
      'Contemporary stage drama and classical movement directed by acclaimed regional repertory artists.',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'Theatre',
    daysAhead: 16,
    hourUtc: 14,
    ticketPrice: '650.00',
    totalSeats: 180,
    seatsAvailable: 64,
    imageUrl: '/images/events/theatre-performing-arts.webp',
  },
  {
    eventCode: 'EVT-DOB-2026',
    name: 'DevOps Automation Bootcamp',
    description:
      'Practical lab on GitHub Actions CI/CD pipelines, multi-stage Docker builds, database migrations, and zero-downtime releases.',
    venue: 'Magarpatta Cybercity Convention Hall, Pune',
    category: 'Workshops',
    daysAhead: 28,
    hourUtc: 4,
    ticketPrice: '1999.00',
    totalSeats: 100,
    seatsAvailable: 47,
    imageUrl: '/images/events/devops-automation-bootcamp.webp',
  },
  {
    eventCode: 'EVT-DIE-2026',
    name: 'Design and Innovation Expo',
    description:
      'Interactive showcase of product design systems, accessibility engineering, and industrial hardware prototypes.',
    venue: 'World Trade Center, Bengaluru',
    category: 'Conference',
    daysAhead: 33,
    hourUtc: 5,
    ticketPrice: '1299.00',
    totalSeats: 220,
    seatsAvailable: 175,
    imageUrl: '/images/events/design-innovation-expo.webp',
  },
  {
    eventCode: 'EVT-CSC-2026',
    name: 'Cybersecurity Conference',
    description:
      'Application security, threat modeling, OAuth/JWT hardening, and live incident-response tabletop drills.',
    venue: 'India Habitat Centre, New Delhi',
    category: 'Technology',
    daysAhead: 37,
    hourUtc: 4,
    ticketPrice: '2199.00',
    totalSeats: 150,
    seatsAvailable: 0,
    imageUrl: '/images/events/cybersecurity-conference.webp',
  },
  {
    eventCode: 'EVT-TCF-2026',
    name: 'Technology Career Fair',
    description:
      'Meet engineering teams hiring across backend, frontend, QA automation, and platform reliability roles.',
    venue: 'HICC Novotel, Hyderabad',
    category: 'Technology',
    daysAhead: 12,
    hourUtc: 4,
    ticketPrice: '299.00',
    totalSeats: 400,
    seatsAvailable: 310,
    imageUrl: '/images/events/technology-career-fair.webp',
  },
  {
    eventCode: 'EVT-DPW-2026',
    name: 'Digital Photography Workshop',
    description:
      'Master street composition, natural lighting, and color grading workflows with working editorial photographers.',
    venue: 'Kala Ghoda Arts Precinct, Mumbai',
    category: 'Workshops',
    daysAhead: 20,
    hourUtc: 6,
    ticketPrice: '1199.00',
    totalSeats: 45,
    seatsAvailable: 7,
    imageUrl: '/images/events/digital-photography-workshop.webp',
  },
];

async function main(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error(
      'Refusing to run demo seed in production without ALLOW_DEMO_SEED=true. Use bootstrap-admin for production admin creation.',
    );
  }

  if (!isProduction) {
    const demoUserPasswordHash = await bcrypt.hash('DemoUser@123', 10);
    const demoAdminPasswordHash = await bcrypt.hash('DemoAdmin@123', 10);

    // Idempotent local demo accounts (never created in production environments)
    await prisma.user.upsert({
      where: { email: normalizeEmail('user@eventsphere.local') },
      update: {},
      create: {
        name: 'Aarav Demo User',
        email: normalizeEmail('user@eventsphere.local'),
        passwordHash: demoUserPasswordHash,
        role: UserRole.USER,
      },
    });

    await prisma.user.upsert({
      where: { email: normalizeEmail('admin@eventsphere.local') },
      update: {},
      create: {
        name: 'Priya Demo Admin',
        email: normalizeEmail('admin@eventsphere.local'),
        passwordHash: demoAdminPasswordHash,
        role: UserRole.ADMIN,
      },
    });
  }

  // Idempotent event seed: create only if eventCode does not exist, never overwrite genuine bookings/capacity!
  for (const item of DEMO_EVENTS) {
    const normalizedCode = normalizeEventCode(item.eventCode);
    await prisma.event.upsert({
      where: { eventCode: normalizedCode },
      update: {},
      create: {
        eventCode: normalizedCode,
        name: item.name,
        description: item.description,
        venue: item.venue,
        category: item.category,
        dateTime: futureDate(item.daysAhead, item.hourUtc),
        ticketPrice: item.ticketPrice,
        totalSeats: item.totalSeats,
        seatsAvailable: item.seatsAvailable,
        imageUrl: item.imageUrl,
      },
    });
  }

  console.log(
    isProduction
      ? `Seeded ${DEMO_EVENTS.length} fictional demo events idempotently (no demo accounts created in production).`
      : `Seeded ${DEMO_EVENTS.length} demo events and local demo accounts idempotently.`,
  );
}

main()
  .catch((err) => {
    console.error('Demo seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
