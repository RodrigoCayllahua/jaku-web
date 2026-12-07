import Link from 'next/link';
import { ArrowRight, Compass, MapPin, Wallet } from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';

export const dynamic = 'force-dynamic';

export default function PaginaComoFunciona() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6">
          <BackButton fallbackHref="/" label="Volver" />
        </div>
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            Guía de uso JAKU
          </span>
          <h1 className="font-display text-3xl font-extrabold text-[#0B1226] sm:text-4xl">
            Cómo descubrir tu plan ideal en Huamanga
          </h1>
          <p className="text-base leading-relaxed text-[#475569]">
            JAKU resuelve una necesidad concreta: ayudarte a decidir dónde ir según
            tu presupuesto, cercanía y preferencias sin perder tiempo.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          {[
            {
              paso: '01',
              titulo: 'Elige cuánto quieres gastar por persona',
              descripcion:
                'Selecciona entre económico (hasta S/ 20), intermedio (S/ 21 a S/ 50) o especial (más de S/ 50), o ingresa un monto exacto en soles (S/). El presupuesto siempre es referencial por persona.',
              icono: Wallet,
            },
            {
              paso: '02',
              titulo: 'Descubre lugares en lista o en el mapa interactivo',
              descripcion:
                'Filtra por categoría (restaurantes, pollerías, cevicherías, chifas, cafés, bares, miradores) o activa tu ubicación para ordenar los negocios por cercanía real desde donde estás en Huamanga.',
              icono: Compass,
            },
            {
              paso: '03',
              titulo: 'Revisa detalles, horarios y reels de ofertas',
              descripcion:
                'Cada establecimiento muestra horarios de atención reales, dirección exacta, fotografías, platillos y servicios top, así como reels con promociones vigentes.',
              icono: MapPin,
            },
          ].map((item) => {
            const Icono = item.icono;
            return (
              <div
                key={item.paso}
                className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-start sm:p-8"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E6F1FF] text-[#1E56F0]">
                  <Icono className="h-7 w-7" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FF5A0F]">
                    Paso {item.paso}
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#0B1226]">
                    {item.titulo}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475569]">
                    {item.descripcion}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <section className="mt-12 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0B1226]">
            Preguntas frecuentes
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                pregunta: '¿Los precios son por persona?',
                respuesta:
                  'Sí. Cada local indica su precio referencial por persona en soles (S/) para ayudarte a comparar rápido.',
              },
              {
                pregunta: '¿Cómo guardo mis favoritos?',
                respuesta:
                  'Crea tu cuenta gratis en segundos y toca el corazón en cualquier lugar para tener tu lista siempre vinculada.',
              },
              {
                pregunta: '¿Tienes un negocio en Huamanga?',
                respuesta:
                  'Regístralo desde "Registrar negocio" para administrar tus platillos, ofertas, horarios y equipo de trabajo.',
              },
            ].map((faq) => (
              <div
                key={faq.pregunta}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h3 className="font-display text-sm font-bold text-[#0B1226]">
                  {faq.pregunta}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                  {faq.respuesta}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D5E5FF] bg-[#E6F1FF]/60 p-6 sm:p-8">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1226]">
              ¿Todo listo para salir hoy?
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              Explora los negocios verificados en el centro histórico y alrededores.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/mapa"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D5E5FF] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1226] transition hover:bg-slate-50"
            >
              Ver en el mapa
            </Link>
            <Link
              href="/explorar"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E56F0] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1640B8]"
            >
              Explorar lugares ahora
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>

      <PiePagina />
    </div>
  );
}
