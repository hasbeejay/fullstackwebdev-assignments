import 'dotenv/config';
import { DataSource } from 'typeorm';
import { InitialFixFlow1760000000000 } from '../migrations/1760000000000-InitialFixFlow';
import * as entities from './orm.entities';

export function makeDataSource() {
  return new DataSource({
    type: 'postgres',
    url:
      process.env.DATABASE_URL ||
      'postgresql://fixflow_user:fixflow_password@localhost:5432/fixflow',
    poolSize: Number(process.env.PG_POOL_MAX) || 10,
    entities: Object.values(entities),
    synchronize: false,
    migrations: [InitialFixFlow1760000000000],
  });
}

// CLI entry point. Nest creates its own instance after test configuration is loaded.
export default makeDataSource();
