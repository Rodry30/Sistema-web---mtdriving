export class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) {
    super(mensaje);
  }
}

export async function solicitar<T>(ruta: string, options?: RequestInit): Promise<T> {
  const response = await fetch(ruta, options);
  if (!response.ok) {
    const respuesta = await response.json().catch(() => null);
    throw new ErrorApi(response.status, respuesta?.error ?? 'No fue posible comunicarse con el servidor.');
  }
  return response.json();
}

export const enviar = <T>(ruta: string, metodo: 'POST' | 'PUT' | 'PATCH', datos: unknown) =>
  solicitar<T>(ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
