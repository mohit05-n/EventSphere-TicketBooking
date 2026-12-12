export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EventSphere API',
    version: '1.0.0',
    description:
      'Production-ready Event Ticket Booking System API built with Express, TypeScript, PostgreSQL, and Prisma. Supports JWT authentication, RBAC (USER/ADMIN), event search/filtering, atomic concurrency-safe bookings, and transactional cancellations.',
  },
  servers: [
    {
      url: '/',
      description: 'Current origin',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Validation failed' },
              details: { nullable: true },
            },
            required: ['code', 'message'],
          },
        },
        required: ['error'],
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Aarav Mehta' },
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
          role: { type: 'string', enum: ['USER', 'ADMIN'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/User' },
          token: { type: 'string' },
        },
      },
      Event: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          eventCode: { type: 'string', example: 'EVT-CES-2026' },
          name: { type: 'string', example: 'Cloud Engineering Summit' },
          description: { type: 'string' },
          venue: { type: 'string', example: 'BIEC Bengaluru' },
          category: { type: 'string', example: 'Technology' },
          dateTime: { type: 'string', format: 'date-time' },
          ticketPrice: { type: 'number', example: 2499.0 },
          seatsAvailable: { type: 'integer', example: 142 },
          totalSeats: { type: 'integer', example: 300 },
          imageUrl: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          bookingReference: { type: 'string', example: 'BKG-A1B2C3D4' },
          userId: { type: 'string', format: 'uuid' },
          eventId: { type: 'string', format: 'uuid' },
          tickets: { type: 'integer', example: 2 },
          pricePerTicket: { type: 'number', example: 2499.0 },
          totalPrice: { type: 'number', example: 4998.0 },
          bookedAt: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] },
          cancelledAt: { type: 'string', format: 'date-time', nullable: true },
          eventCodeSnapshot: { type: 'string' },
          eventNameSnapshot: { type: 'string' },
          eventVenueSnapshot: { type: 'string' },
          eventDateTimeSnapshot: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness and database readiness check',
        responses: {
          200: { description: 'Service and PostgreSQL are healthy' },
          503: { description: 'Database unavailable' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new USER account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Aarav Mehta' },
                  email: { type: 'string', format: 'email', example: 'aarav@example.com' },
                  password: { type: 'string', example: 'StrongPass123!' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Account created',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
          },
          400: { description: 'Validation error' },
          403: { description: 'Public registration attempted privileged role' },
          409: { description: 'Email already exists' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Login and obtain JWT bearer token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login successful',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
          },
          400: { description: 'Validation error' },
          401: { description: 'Invalid credentials' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Current authenticated user' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'List upcoming non-deleted events sorted by date',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'List of upcoming events' },
          401: { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Events'],
        summary: 'Create a new event (Admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'eventCode',
                  'name',
                  'description',
                  'venue',
                  'category',
                  'dateTime',
                  'ticketPrice',
                  'totalSeats',
                ],
                properties: {
                  eventCode: { type: 'string', example: 'EVT-CES-2026' },
                  name: { type: 'string' },
                  description: { type: 'string' },
                  venue: { type: 'string' },
                  category: { type: 'string' },
                  dateTime: { type: 'string', format: 'date-time' },
                  ticketPrice: { type: 'number', example: 1499 },
                  totalSeats: { type: 'integer', example: 200 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Event created' },
          400: { description: 'Validation error' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden (Admin required)' },
          409: { description: 'Duplicate event code' },
        },
      },
    },
    '/api/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Search and filter upcoming events with pagination',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'name', in: 'query', schema: { type: 'string' } },
          { name: 'venue', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: {
          200: { description: 'Paginated filtered events' },
          400: { description: 'Invalid filter query parameters' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Get event details by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Event details' },
          400: { description: 'Invalid UUID' },
          401: { description: 'Unauthorized' },
          404: { description: 'Event not found' },
        },
      },
      put: {
        tags: ['Events'],
        summary: 'Update event details (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Updated event' },
          400: { description: 'Validation error' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden' },
          404: { description: 'Event not found' },
          409: { description: 'Duplicate eventCode or capacity conflict' },
        },
      },
      delete: {
        tags: ['Events'],
        summary: 'Soft-delete an event without confirmed bookings (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Event soft-deleted' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden' },
          404: { description: 'Event not found' },
          409: { description: 'Event has confirmed bookings' },
        },
      },
    },
    '/api/events/{id}/book': {
      post: {
        tags: ['Bookings'],
        summary: 'Atomically reserve tickets for an upcoming event',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tickets'],
                properties: { tickets: { type: 'integer', minimum: 1, example: 2 } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Booking confirmed' },
          400: { description: 'Invalid ticket quantity' },
          401: { description: 'Unauthorized' },
          404: { description: 'Event not found' },
          409: { description: 'Insufficient seats or event already started' },
        },
      },
    },
    '/api/events/{id}/add-seats': {
      post: {
        tags: ['Events'],
        summary: 'Atomically add seat capacity to an event (Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['seats'],
                properties: { seats: { type: 'integer', minimum: 1, example: 50 } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Seat capacity increased' },
          400: { description: 'Invalid seats value' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden' },
          404: { description: 'Event not found' },
        },
      },
    },
    '/api/bookings/me': {
      get: {
        tags: ['Bookings'],
        summary: 'List authenticated user booking history',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'User bookings list' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/bookings/{id}/cancel': {
      post: {
        tags: ['Bookings'],
        summary: 'Atomically cancel a confirmed booking before event start',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Booking cancelled and seats restored' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden (not booking owner)' },
          404: { description: 'Booking not found' },
          409: { description: 'Already cancelled or event already started' },
        },
      },
    },
    '/api/admin/summary': {
      get: {
        tags: ['Admin'],
        summary: 'Aggregate event and reservation metrics (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Summary metrics' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden' },
        },
      },
    },
    '/api/admin/events': {
      get: {
        tags: ['Admin'],
        summary: 'List all active events with confirmed booking counts (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Admin event table data' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden' },
        },
      },
    },
  },
} as const;
