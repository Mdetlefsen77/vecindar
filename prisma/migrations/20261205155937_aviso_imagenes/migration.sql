-- AlterTable
ALTER TABLE "avisos" ADD COLUMN     "imagenes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Copia la foto de cada aviso que la tenga; el resto queda con '{}' (nunca NULL)
UPDATE "avisos" SET "imagenes" = CASE WHEN "imagen" IS NOT NULL THEN ARRAY["imagen"] ELSE '{}' END;

-- AlterTable
ALTER TABLE "avisos" DROP COLUMN "imagen";
