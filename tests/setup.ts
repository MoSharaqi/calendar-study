import { config } from 'dotenv';

// Load .env.test.local, then .env.local, for integration tests. Unit tests need no env.
config({ path: '.env.test.local', quiet: true });
config({ path: '.env.local', quiet: true });
