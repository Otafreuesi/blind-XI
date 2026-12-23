import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const rooms=sqliteTable('rooms',{
 code:text('code').primaryKey(),
 payload:text('payload').notNull(),
 version:integer('version').notNull(),
 updated:integer('updated').notNull()
})
