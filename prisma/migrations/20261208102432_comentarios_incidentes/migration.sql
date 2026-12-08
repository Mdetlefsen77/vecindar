-- CreateTable
CREATE TABLE "comentarios_incidentes" (
    "id" SERIAL NOT NULL,
    "incidenteId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comentarios_incidentes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comentarios_incidentes_incidenteId_idx" ON "comentarios_incidentes"("incidenteId");

-- CreateIndex
CREATE INDEX "comentarios_incidentes_usuarioId_idx" ON "comentarios_incidentes"("usuarioId");

-- AddForeignKey
ALTER TABLE "comentarios_incidentes" ADD CONSTRAINT "comentarios_incidentes_incidenteId_fkey" FOREIGN KEY ("incidenteId") REFERENCES "incidentes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios_incidentes" ADD CONSTRAINT "comentarios_incidentes_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
