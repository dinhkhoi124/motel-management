import { DataSource } from 'typeorm'
import { databaseOptions } from './options'

// Used by the TypeORM command line.
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')

export default new DataSource(databaseOptions(url))
