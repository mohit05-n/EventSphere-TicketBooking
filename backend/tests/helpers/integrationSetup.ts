// Integration test environment guard.
// Ensures integration tests never accidentally target development or production databases.
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

process.env.NODE_ENV = 'test';

const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  'postgresql://eventsphere:eventsphere_dev_password@localhost:5433/eventsphere_test?schema=public';

if (!testDbUrl.includes('test')) {
  throw new Error(`Refusing to run integration tests against non-test database URL: ${testDbUrl}`);
}

process.env.DATABASE_URL = testDbUrl;
process.env.DIRECT_URL = testDbUrl;
