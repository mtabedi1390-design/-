import { boolean, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const selections = pgTable("selections", {
  id: uuid("id").primaryKey().defaultRandom(),
  selectedValue: text("selected_value").notNull(),
  itemCount: text("item_count").notNull(),
  providerName: text("provider_name").notNull(),
  interfaceName: text("interface_name").notNull(),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).notNull(),
  totalBytesReceived: integer("total_bytes_received").notNull(),
  bytesConsumed: integer("bytes_consumed").notNull(),
  bytesDiscarded: integer("bytes_discarded").notNull(),
  entropyBits: integer("entropy_bits").notNull(),
  algorithm: text("algorithm").notNull(),
  rejectionCount: integer("rejection_count").notNull(),
  requestCount: integer("request_count").notNull(),
  genuineProviderOutput: boolean("genuine_provider_output").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
