

import 'dotenv/config';
import app from './app';
import { runMigrations } from './db/migrate';
import { seedAdmin } from './db/seedAdmin';

const PORT = Number(process.env.PORT) || 4000;

async function startServer(): Promise<void> {
  await runMigrations();
  await seedAdmin();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
