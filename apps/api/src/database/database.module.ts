import { Module } from '@nestjs/common';
import pg from 'pg';

export const DATABASE_POOL = 'DATABASE_POOL';

// One shared connection pool for the API's own tables. Creating it does not connect, so routes
// that never touch the database keep working when DATABASE_URL is missing. Uses the pooled
// connection string; every multi-statement operation runs inside one transaction.
@Module({
  providers: [
    {
      provide: DATABASE_POOL,
      useFactory: () => {
        const pool = new pg.Pool({
          connectionString: process.env.DATABASE_URL,
          max: 5,
        });
        // Without a listener, an error on an idle connection crashes the process.
        pool.on('error', (error) =>
          console.error('Database pool error:', error.message),
        );
        return pool;
      },
    },
  ],
  exports: [DATABASE_POOL],
})
export class DatabaseModule {}
