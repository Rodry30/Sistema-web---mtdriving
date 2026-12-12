import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import MarcoAcceso from '../components/MarcoAcceso';
import { Button, Field, inputCls } from '../components/ui';

export default function Acceso({ iniciar }: { iniciar: (correo: string, clave: string) => Promise<void> }) {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function ingresar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await iniciar(correo, clave);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
      setEnviando(false);
    }
  }

  return (
    <MarcoAcceso>
      <h1 className="text-[clamp(2.1rem,4.4vw,3.2rem)] font-[460] leading-none tracking-[-0.045em] text-ink">Iniciar sesión</h1>
      <p className="mt-3 mb-7 text-sm text-muted">Ingresa con tu cuenta de MTDRIVING.</p>
      <form className="space-y-5" onSubmit={ingresar}>
        <Field label="Correo electrónico">
          <input className={inputCls} type="email" autoComplete="username" required maxLength={254}
            value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </Field>
        <div className="relative">
          <Field label="Contraseña">
            <input className={inputCls + ' pr-12 [&::-ms-reveal]:hidden'} type={mostrarClave ? 'text' : 'password'}
              autoComplete="current-password" required maxLength={128}
              value={clave} onChange={(e) => setClave(e.target.value)} />
          </Field>
          <Button type="button" variant="ghost"
            className="absolute right-0 bottom-0 min-h-0 h-10 w-11 rounded-lg px-0 py-0"
            aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onClick={() => setMostrarClave((visible) => !visible)}>
            {mostrarClave ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </Button>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <Button className="mt-2 w-full justify-center" type="submit" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
          <ArrowRight size={17} aria-hidden="true" />
        </Button>
      </form>
    </MarcoAcceso>
  );
}
