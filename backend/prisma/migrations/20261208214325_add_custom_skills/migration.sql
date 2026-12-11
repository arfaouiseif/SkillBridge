/*
  Warnings:

  - A unique constraint covering the columns `[normalized_name]` on the table `skills` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `normalized_name` to the `skills` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "skills" ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "created_by_id" INTEGER,
ADD COLUMN     "normalized_name" TEXT ;

-- Backfill the normalised name of the existing skills (the seed names have no accents)
UPDATE "skills" SET "normalized_name" = lower(trim("name"));

-- Every row has a value now
ALTER TABLE "skills" ALTER COLUMN "normalized_name" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "skills_normalized name_key" ON "skills"("normalized_name");

-- AddForeignKey
ALTER TABLE "skills" ADD CONSTRAINT "skills_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
