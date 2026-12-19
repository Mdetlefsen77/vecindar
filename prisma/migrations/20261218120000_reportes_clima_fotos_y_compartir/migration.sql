-- AlterEnum
ALTER TYPE "TipoEventoPublicacion" ADD VALUE 'CLIMA';

-- Hasta 3 fotos por reporte de clima: la foto única pasa a la lista.
ALTER TABLE "reportes_clima" ADD COLUMN "imagenes" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "reportes_clima" SET "imagenes" = ARRAY["foto"] WHERE "foto" IS NOT NULL;
ALTER TABLE "reportes_clima" DROP COLUMN "foto";
