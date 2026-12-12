import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const prisma = new PrismaClient();

const DEMO_IMAGE_MAP: Record<string, string> = {
  'EVT-SFM-2026': '/images/events/startup-founders-meetup.webp',
  'EVT-AIML-2026': '/images/events/ai-machine-learning-workshop.webp',
  'EVT-TCF-2026': '/images/events/technology-career-fair.webp',
  'EVT-CES-2026': '/images/events/cloud-engineering-summit.webp',
  'EVT-JSD-2026': '/images/events/javascript-developers-conference.webp',
  'EVT-LMF-2026': '/images/events/live-music-festival.webp',
  'EVT-NFC-2026': '/images/events/national-football-championship.webp',
  'EVT-TPA-2026': '/images/events/theatre-performing-arts.webp',
  'EVT-DOB-2026': '/images/events/devops-automation-bootcamp.webp',
  'EVT-DIE-2026': '/images/events/design-innovation-expo.webp',
  'EVT-CSC-2026': '/images/events/cybersecurity-conference.webp',
  'EVT-DPW-2026': '/images/events/digital-photography-workshop.webp',
};

const CATEGORY_FALLBACK_MAP: Record<string, string> = {
  music: '/images/events/fallback-music.webp',
  technology: '/images/events/fallback-technology.webp',
  sports: '/images/events/fallback-sports.webp',
  conference: '/images/events/fallback-conference.webp',
  theatre: '/images/events/fallback-theatre.webp',
  workshops: '/images/events/fallback-workshops.webp',
};

function resolveFallbackByCategory(category: string): string {
  return (
    CATEGORY_FALLBACK_MAP[category.trim().toLowerCase()] ??
    '/images/events/fallback-conference.webp'
  );
}

async function main(): Promise<void> {
  const existingEvents = await prisma.event.findMany({
    select: { id: true, eventCode: true, name: true, category: true, imageUrl: true },
    orderBy: { dateTime: 'asc' },
  });

  let updatedCount = 0;
  for (const event of existingEvents) {
    const mappedUrl =
      DEMO_IMAGE_MAP[event.eventCode] ??
      (event.imageUrl ? event.imageUrl : resolveFallbackByCategory(event.category));

    if (event.imageUrl !== mappedUrl) {
      await prisma.event.update({
        where: { id: event.id },
        data: { imageUrl: mappedUrl },
      });
      updatedCount += 1;
      console.log(`Updated ${event.eventCode} (${event.name}) -> ${mappedUrl}`);
    }
  }

  console.log(
    `Non-destructive event image update complete. Inspected ${existingEvents.length} events, updated ${updatedCount}.`,
  );
}

main()
  .catch((err) => {
    console.error('Event image update failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
