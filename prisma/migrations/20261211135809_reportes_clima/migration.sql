-- CreateEnum
CREATE TYPE "TipoReporteClima" AS ENUM ('GRANIZO', 'LLUVIA_FUERTE', 'VIENTO_FUERTE', 'CALLE_ANEGADA');

-- CreateTable
CREATE TABLE "reportes_clima" (
    "id" SERIAL NOT NULL,
    "autorId" INTEGER NOT NULL,
    "tipo" "TipoReporteClima" NOT NULL,
    "detalle" TEXT,
    "foto" TEXT,
    "latitud" DOUBLE PRECISION NOT NULL,
    "longitud" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reportes_clima_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reportes_clima_createdAt_idx" ON "reportes_clima"("createdAt");

-- CreateIndex
CREATE INDEX "reportes_clima_autorId_createdAt_idx" ON "reportes_clima"("autorId", "createdAt");

-- AddForeignKey
ALTER TABLE "reportes_clima" ADD CONSTRAINT "reportes_clima_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
