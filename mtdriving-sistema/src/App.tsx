import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useStore, type Modulo } from './data/store';
import { Conexion } from './data/conexion';
import { ToastProvider } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import Panel from './pages/Panel';
import Interesados from './pages/Interesados';
import Alumnos, { FichaAlumno } from './pages/Alumnos';
import Clases from './pages/Clases';
import Pagos from './pages/Pagos';
import Flota from './pages/Flota';
import Inventario from './pages/Inventario';
import Configuracion from './pages/Configuracion';
import Usuarios from './pages/Usuarios';

function Protegida({ modulo, children }: { modulo: Modulo; children: ReactNode }) {
  const { puede } = useStore();
  return puede(modulo) === 'ninguno' ? <Navigate to="/" replace /> : <>{children}</>;
}

function Rutas() {
  const { usuario } = useStore();
  if (!usuario) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Panel />} />
        <Route path="/interesados" element={<Protegida modulo="interesados"><Interesados /></Protegida>} />
        <Route path="/alumnos" element={<Protegida modulo="alumnos"><Alumnos /></Protegida>} />
        <Route path="/alumnos/:id" element={<Protegida modulo="alumnos"><FichaAlumno /></Protegida>} />
        <Route path="/clases" element={<Protegida modulo="clases"><Clases /></Protegida>} />
        <Route path="/pagos" element={<Protegida modulo="pagos"><Pagos /></Protegida>} />
        <Route path="/flota" element={<Protegida modulo="flota"><Flota /></Protegida>} />
        <Route path="/inventario" element={<Protegida modulo="inventario"><Inventario /></Protegida>} />
        <Route path="/configuracion" element={<Protegida modulo="config"><Configuracion /></Protegida>} />
        {import.meta.env.VITE_PERSISTENCIA === 'postgres' && (
          <Route path="/usuarios" element={<Protegida modulo="usuarios"><Usuarios /></Protegida>} />
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <Conexion>
      <ToastProvider>
        <HashRouter>
          <Rutas />
        </HashRouter>
      </ToastProvider>
    </Conexion>
  );
}
