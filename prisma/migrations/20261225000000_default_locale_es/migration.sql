-- New accounts start in Spanish. Existing accounts keep their saved language.
ALTER TABLE "User" ALTER COLUMN "locale" SET DEFAULT 'es';
