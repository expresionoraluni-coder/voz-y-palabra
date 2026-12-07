"use client";

import { useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import Boton from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { borrarCierresDeMisGrupos } from "./acciones-cierres";

export default function BorrarCierres({ unidades }: {
  unidades: { id: string; nombre: string; orden: number }[];
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const descripcion = useId();
  const [unidadId, setUnidadId] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<{ mensaje: string; error: boolean } | null>(null);
  const unidad = unidades.find((opcion) => opcion.id === unidadId);

  async function borrar() {
    if (!unidad || ocupado) return;
    dialogo.current?.close();
    setOcupado(true);
    setResultado(null);
    try {
      const respuesta = await borrarCierresDeMisGrupos(unidad.id);
      if (!respuesta.ok) {
        setResultado({ mensaje: respuesta.error, error: true });
      } else if (respuesta.borradas === 0) {
        setResultado({ mensaje: `No hay reflexiones de cierre de la Unidad ${unidad.orden} en tus grupos.`, error: false });
      } else {
        const cantidad = respuesta.borradas === 1 ? "1 reflexión de cierre" : `${respuesta.borradas} reflexiones de cierre`;
        setResultado({ mensaje: `Se borraron ${cantidad} de la Unidad ${unidad.orden}.`, error: false });
      }
    } catch {
      setResultado({ mensaje: "No pudimos confirmar el resultado. Vuelve a intentarlo para borrar los cierres pendientes.", error: true });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section id="cierres-de-unidad" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-900/80 sm:p-5" aria-labelledby="cierres-de-unidad-titulo">
      <h2 id="cierres-de-unidad-titulo" className="text-lg font-semibold text-slate-900 dark:text-slate-50">Reflexiones de cierre de unidad</h2>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="w-full sm:w-80">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Unidad</span>
          <Select value={unidadId} disabled={ocupado} onChange={(evento) => { setUnidadId(evento.target.value); setResultado(null); }}>
            <option value="">Selecciona una unidad</option>
            {unidades.map((opcion) => (
              <option key={opcion.id} value={opcion.id}>Unidad {opcion.orden}. {opcion.nombre}</option>
            ))}
          </Select>
        </label>
        <Boton variant="secondary" disabled={!unidad} cargando={ocupado} onClick={() => dialogo.current?.showModal()}>
          <Trash2 className="size-4" aria-hidden="true" />
          {ocupado ? "Borrando cierres…" : "Borrar cierres de todos mis grupos"}
        </Boton>
      </div>
      {resultado && (
        <p role={resultado.error ? "alert" : "status"} className={`mt-3 text-sm ${resultado.error ? "text-rose-700 dark:text-rose-300" : "text-slate-700 dark:text-slate-300"}`}>
          {resultado.mensaje}
        </p>
      )}

      <dialog ref={dialogo} aria-labelledby={titulo} aria-describedby={descripcion} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50">
        <h3 id={titulo} className="text-lg font-semibold">Borrar cierres de la Unidad {unidad?.orden}</h3>
        <p id={descripcion} className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Se borrarán las reflexiones de cierre de «{unidad?.nombre}» en todos tus grupos. Esta acción es permanente. Los estudiantes afectados tendrán que escribir su cierre de nuevo para continuar.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Boton variant="secondary" autoFocus onClick={() => dialogo.current?.close()}>Cancelar</Boton>
          <Boton variant="destructive" onClick={borrar}>Borrar todos los cierres</Boton>
        </div>
      </dialog>
    </section>
  );
}
