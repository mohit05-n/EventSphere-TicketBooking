import { expect, test } from '@playwright/test';

test.describe('EventSphere End-to-End Assessment Flows', () => {
  test('User journey: register, login, browse, search, filter, book 2 tickets, verify My Bookings, cancel, verify seat restoration & no double cancel, and verify non-admin restriction', async ({
    page,
    request,
  }, testInfo) => {
    const uniqueSuffix = `${testInfo.project.name}-${Date.now()}`;
    const userEmail = `e2e.user.${uniqueSuffix}@example.com`;
    const userPassword = 'UserPass123!';
    const isMobile = testInfo.project.name === 'mobile-chrome';

    // 1. Register as a new user
    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('E2E Test User');
    await page.getByLabel(/email address/i).fill(userEmail);
    await page.getByLabel(/^password$/i).fill(userPassword);
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(
      page.getByRole('heading', { name: /discover experiences worth remembering/i }),
    ).toBeVisible();

    // Verify logout and explicit login as the new user
    if (isMobile) {
      await page.getByRole('button', { name: /toggle navigation menu/i }).click();
    }
    await page.getByRole('button', { name: /logout/i }).click();
    await expect(page.getByRole('heading', { name: /sign in to eventsphere/i })).toBeVisible();

    await page.getByLabel(/email address/i).fill(userEmail);
    await page.getByLabel(/^password$/i).fill(userPassword);
    await page.getByRole('button', { name: /sign in/i }).click();

    // 2. Browse upcoming events and verify every event photo loads without broken images
    await expect(page.getByText('Cloud Engineering Summit')).toBeVisible();
    await expect(page.getByText('Live Music Festival')).toBeVisible();
    await expect(page.getByText('National Football Championship')).toBeVisible();

    const eventImages = page.locator('article img');
    const imageCount = await eventImages.count();
    expect(imageCount).toBeGreaterThanOrEqual(4);
    const loadedSources = await eventImages.evaluateAll((imgs) =>
      imgs.map((node) => {
        const img = node as HTMLImageElement;
        return {
          src: img.getAttribute('src') || '',
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          alt: img.getAttribute('alt') || '',
        };
      }),
    );
    for (const item of loadedSources) {
      expect(item.complete).toBe(true);
      expect(item.naturalWidth).toBeGreaterThan(0);
      expect(item.alt.length).toBeGreaterThan(5);
    }
    const uniqueSrcs = new Set(loadedSources.map((i) => i.src));
    expect(uniqueSrcs.size).toBe(loadedSources.length);

    // 17. Verify normal user cannot see Admin Dashboard or access /admin or admin API
    if (isMobile) {
      await page.getByRole('button', { name: /toggle navigation menu/i }).click();
      await expect(page.getByRole('link', { name: /admin dashboard/i })).toHaveCount(0);
      await page.getByRole('button', { name: /toggle navigation menu/i }).click();
    } else {
      await expect(page.getByRole('link', { name: /admin dashboard/i })).toHaveCount(0);
    }

    // Verify direct API call as normal user is forbidden (403)
    const loginApiRes = await request.post('/api/auth/login', {
      data: { email: userEmail, password: userPassword },
    });
    const loginJson = await loginApiRes.json();
    const forbiddenCreate = await request.post('/api/events', {
      headers: { Authorization: `Bearer ${loginJson.token}` },
      data: {
        eventCode: 'EVT-UNAUTH-E2E',
        name: 'Forbidden Event',
        description: 'Should be rejected',
        venue: 'Venue',
        category: 'Music',
        dateTime: '2028-10-01T10:00:00.000Z',
        ticketPrice: 500,
        totalSeats: 10,
      },
    });
    expect(forbiddenCreate.status()).toBe(403);

    // 3. Search by event name
    const searchInput = page.getByLabel(/search events by name/i);
    await searchInput.fill('Cloud Engineering');
    await expect(page.getByText('Cloud Engineering Summit')).toBeVisible();
    await expect(page.getByText('Live Music Festival')).toHaveCount(0);

    // Clear search and 4. Filter by category
    await searchInput.fill('');
    await page.getByRole('tab', { name: 'Music' }).click();
    await expect(page.getByText('Live Music Festival')).toBeVisible();
    await expect(page.getByText('Cloud Engineering Summit')).toHaveCount(0);

    await page.getByRole('tab', { name: 'All Events' }).click();
    await expect(page.getByText('Live Music Festival')).toBeVisible();

    // Check initial seats on Live Music Festival (50)
    const musicCard = page.locator('article', { hasText: 'Live Music Festival' });
    const initialSeatsText = await musicCard.getByText(/seats left/i).innerText();
    const initialSeats = parseInt(initialSeatsText, 10);

    // 5. Book two tickets
    await musicCard.getByRole('button', { name: /book tickets/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /increase ticket quantity/i }).click();
    await expect(page.getByTestId('ticket-quantity-value')).toHaveText('2');
    await expect(page.getByTestId('booking-total-price')).toContainText('3,000.00');
    await page.getByRole('button', { name: /confirm booking/i }).click();

    await expect(page.getByText(/seats reserved successfully/i)).toBeVisible();
    const bookingRef = await page
      .locator('dialog, [role="dialog"]')
      .locator('span.font-mono')
      .last()
      .innerText();
    await page.getByRole('button', { name: /^done$/i }).click();

    // 6. Verify available seats decrease by two
    await expect(musicCard.getByText(`${initialSeats - 2} seats left`)).toBeVisible();

    // 7. Open My Bookings & 8. Verify correct booking total
    if (isMobile) {
      await page.getByRole('button', { name: /toggle navigation menu/i }).click();
    }
    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();

    const bookingRow = page.locator('article', { hasText: bookingRef });
    await expect(bookingRow).toBeVisible();
    await expect(bookingRow).toContainText('3,000.00');
    await expect(bookingRow).toContainText('CONFIRMED');

    // 9. Cancel the booking
    await bookingRow.getByRole('button', { name: /cancel booking/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();

    // 11. Confirm cancelled bookings cannot be cancelled again
    await expect(bookingRow).toContainText('CANCELLED');
    await expect(bookingRow.getByRole('button', { name: /cancel booking/i })).toHaveCount(0);

    // 10. Verify available seats are restored
    if (isMobile) {
      await page.getByRole('button', { name: /toggle navigation menu/i }).click();
    }
    await page.getByRole('link', { name: /explore events/i }).click();
    await expect(
      page
        .locator('article', { hasText: 'Live Music Festival' })
        .getByText(`${initialSeats} seats left`),
    ).toBeVisible();
  });

  test('Admin journey: login as admin, create event, edit event, add seats, and delete eligible event', async ({
    page,
  }, testInfo) => {
    const uniqueCode = `EVT-ADM-${testInfo.project.name === 'mobile-chrome' ? 'M' : 'D'}-${Date.now().toString().slice(-5)}`;
    const isMobile = testInfo.project.name === 'mobile-chrome';

    // 12. Log in as an administrator
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('e2e-admin@eventsphere.local');
    await page.getByLabel(/^password$/i).fill('E2eAdminPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByRole('heading', { name: /admin overview/i })).toBeVisible();

    // 13. Create an event
    await page
      .getByRole('link', { name: /create event/i })
      .first()
      .click();
    await page.getByLabel(/event code/i).fill(uniqueCode);
    await page.getByLabel(/category/i).selectOption('Workshops');
    await page.getByLabel(/event name/i).fill('E2E Automation Workshop');
    await page.getByLabel(/venue/i).fill('Pune Tech Park');
    await page.getByLabel(/description/i).fill('Playwright end-to-end testing workshop.');
    await page.getByLabel(/ticket price/i).fill('1499');
    await page.getByLabel(/total seats/i).fill('40');
    await page.getByLabel(/date & time/i).fill('2028-11-20T10:30');
    await page.getByRole('button', { name: /create event/i }).click();

    await expect(page.getByRole('heading', { name: /manage events/i })).toBeVisible();
    const row = page.locator('tr', { hasText: uniqueCode });
    await expect(row).toBeVisible();

    // 14. Edit the event
    await row.getByRole('button', { name: /edit/i }).click();
    await page.getByLabel(/event name/i).fill('E2E Automation Workshop Pro');
    await page.getByRole('button', { name: /save changes/i }).click();
    const updatedRow = page.locator('tr', { hasText: 'E2E Automation Workshop Pro' });
    await expect(updatedRow).toBeVisible();

    // 15. Add seats
    await updatedRow.getByRole('button', { name: /add seats/i }).click();
    await page.getByLabel(/additional seats/i).fill('25');
    await page.getByRole('button', { name: /^add seats$/i }).click();
    await expect(updatedRow).toContainText('65 / 65');

    // 16. Delete an eligible event
    await updatedRow.getByRole('button', { name: /delete/i }).click();
    await page.getByRole('button', { name: /^delete event$/i }).click();
    await expect(page.locator('tr', { hasText: uniqueCode })).toHaveCount(0);

    // Responsive check: verify mobile sidebar opens cleanly if mobile
    if (isMobile) {
      await page.getByRole('button', { name: /open admin sidebar/i }).click();
      await expect(page.getByRole('link', { name: /overview/i })).toBeVisible();
    }
  });
});
