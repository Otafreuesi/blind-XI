CREATE TABLE `rooms` (
  `code` text PRIMARY KEY NOT NULL,
  `payload` text NOT NULL,
  `version` integer NOT NULL,
  `updated` integer NOT NULL
);
